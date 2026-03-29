const express = require('express');
const { supabase } = require('../config/db');
const { auth, authorize } = require('../middleware/auth');
const { processApproval, getPendingApprovals, overrideApproval } = require('../services/approvalEngine');

const router = express.Router();

// GET /api/approvals/rules — Get approval rules
router.get('/rules', auth, authorize('admin'), async (req, res) => {
  try {
    const { data: rules, error } = await supabase
      .from('approval_rules')
      .select('*')
      .eq('company_id', req.user.company_id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    // Enrich each rule with steps and auto-approvers
    for (const rule of (rules || [])) {
      const { data: steps } = await supabase
        .from('approval_steps')
        .select('*')
        .eq('rule_id', rule.id)
        .order('sequence', { ascending: true });

      // Get approver info for each step
      for (const step of (steps || [])) {
        const { data: approver } = await supabase
          .from('users').select('id, name, email, role').eq('id', step.approver_id).single();
        step.approverId = approver || { id: step.approver_id };
      }
      rule.steps = steps || [];

      // Get auto-approvers
      const { data: autoApprovers } = await supabase
        .from('auto_approvers')
        .select('user_id')
        .eq('rule_id', rule.id);

      const autoUserIds = (autoApprovers || []).map(a => a.user_id);
      if (autoUserIds.length > 0) {
        const { data: autoUsers } = await supabase
          .from('users').select('id, name, email, role').in('id', autoUserIds);
        rule.autoApproverIds = autoUsers || [];
      } else {
        rule.autoApproverIds = [];
      }

      // Map fields for frontend compatibility
      rule._id = rule.id;
      rule.isManagerApprover = rule.is_manager_approver;
      rule.ruleType = rule.rule_type;
      rule.minApprovalPercent = rule.min_approval_percent;
      rule.isActive = rule.is_active;
      rule.minAmount = rule.min_amount;
      rule.maxAmount = rule.max_amount;
    }

    res.json(rules || []);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to fetch rules' });
  }
});

// POST /api/approvals/rules — Create approval rule
router.post('/rules', auth, authorize('admin'), async (req, res) => {
  try {
    const { name, isManagerApprover, steps, ruleType, minApprovalPercent, autoApproverIds, minAmount, maxAmount } = req.body;

    // Create rule (multiple rules can be active for different thresholds)
    const { data: rule, error } = await supabase
      .from('approval_rules')
      .insert({
        company_id: req.user.company_id,
        name,
        is_manager_approver: isManagerApprover !== undefined ? isManagerApprover : true,
        rule_type: ruleType || 'sequential',
        min_approval_percent: minApprovalPercent || 100,
        is_active: true,
        min_amount: minAmount || 0,
        max_amount: maxAmount || 999999999
      })
      .select()
      .single();

    if (error) throw error;

    // Insert approval steps
    if (steps && steps.length > 0) {
      await supabase.from('approval_steps').insert(
        steps.map((s, i) => ({
          rule_id: rule.id,
          approver_id: s.approverId,
          approver_name: s.approverName || '',
          role: s.role || '',
          sequence: i,
          is_required: s.isRequired || false
        }))
      );
    }

    // Insert auto-approvers
    if (autoApproverIds && autoApproverIds.length > 0) {
      await supabase.from('auto_approvers').insert(
        autoApproverIds.map(userId => ({
          rule_id: rule.id,
          user_id: userId
        }))
      );
    }

    res.status(201).json({ message: 'Approval rule created', rule });
  } catch (error) {
    console.error('Create rule error:', error);
    res.status(500).json({ message: 'Failed to create rule' });
  }
});

// PUT /api/approvals/rules/:id — Update approval rule
router.put('/rules/:id', auth, authorize('admin'), async (req, res) => {
  try {
    const { name, isManagerApprover, steps, ruleType, minApprovalPercent, autoApproverIds, isActive } = req.body;

    const updates = {};
    if (name !== undefined) updates.name = name;
    if (isManagerApprover !== undefined) updates.is_manager_approver = isManagerApprover;
    if (ruleType !== undefined) updates.rule_type = ruleType;
    if (minApprovalPercent !== undefined) updates.min_approval_percent = minApprovalPercent;
    if (isActive !== undefined) updates.is_active = isActive;

    if (isActive) {
      await supabase.from('approval_rules')
        .update({ is_active: false })
        .eq('company_id', req.user.company_id)
        .neq('id', req.params.id);
    }

    const { data: rule, error } = await supabase
      .from('approval_rules')
      .update(updates)
      .eq('id', req.params.id)
      .eq('company_id', req.user.company_id)
      .select()
      .single();

    if (error || !rule) return res.status(404).json({ message: 'Rule not found' });

    // Update steps if provided
    if (steps !== undefined) {
      await supabase.from('approval_steps').delete().eq('rule_id', rule.id);
      if (steps.length > 0) {
        await supabase.from('approval_steps').insert(
          steps.map((s, i) => ({
            rule_id: rule.id,
            approver_id: s.approverId,
            approver_name: s.approverName || '',
            role: s.role || '',
            sequence: i,
            is_required: s.isRequired || false
          }))
        );
      }
    }

    // Update auto-approvers if provided
    if (autoApproverIds !== undefined) {
      await supabase.from('auto_approvers').delete().eq('rule_id', rule.id);
      if (autoApproverIds.length > 0) {
        await supabase.from('auto_approvers').insert(
          autoApproverIds.map(userId => ({ rule_id: rule.id, user_id: userId }))
        );
      }
    }

    res.json({ message: 'Rule updated', rule });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update rule' });
  }
});

// GET /api/approvals/pending — Get pending approvals for current user
router.get('/pending', auth, authorize('admin', 'manager'), async (req, res) => {
  try {
    const pendingExpenses = await getPendingApprovals(req.user.id, req.user.company_id);
    res.json(pendingExpenses);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to fetch pending approvals' });
  }
});

// POST /api/approvals/:expenseId — Approve or reject
router.post('/:expenseId', auth, authorize('admin', 'manager'), async (req, res) => {
  try {
    const { action, comments } = req.body;
    if (!['approved', 'rejected'].includes(action)) {
      return res.status(400).json({ message: 'Action must be "approved" or "rejected"' });
    }

    const expense = await processApproval(req.params.expenseId, req.user.id, action, comments || '');
    res.json({ message: `Expense ${action}`, expense });
  } catch (error) {
    console.error('Approval error:', error);
    res.status(400).json({ message: error.message });
  }
});

// POST /api/approvals/:expenseId/override — Admin force approve/reject
router.post('/:expenseId/override', auth, authorize('admin'), async (req, res) => {
  try {
    const { action, comments } = req.body;
    if (!['approved', 'rejected'].includes(action)) {
      return res.status(400).json({ message: 'Action must be "approved" or "rejected"' });
    }
    const expense = await overrideApproval(req.params.expenseId, req.user.id, action, comments || '');
    res.json({ message: `Expense ${action} (admin override)`, expense });
  } catch (error) {
    console.error('Override error:', error);
    res.status(400).json({ message: error.message });
  }
});

module.exports = router;
