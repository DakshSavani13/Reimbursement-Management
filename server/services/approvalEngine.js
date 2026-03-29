const { supabase } = require('../config/db');

/**
 * Initialize the approval workflow for an expense.
 */
/**
 * Override an expense status (Admin only).
 */
const overrideApproval = async (expenseId, adminId, action, comments = '') => {
  const { data: expense } = await supabase
    .from('expenses').select('*').eq('id', expenseId).single();

  if (!expense) throw new Error('Expense not found');

  // Mark all pending approvals as overridden
  await supabase.from('approval_logs')
    .update({ action: action, comments: `[ADMIN OVERRIDE] ${comments}`, action_date: new Date().toISOString() })
    .eq('expense_id', expenseId)
    .eq('action', 'pending');

  // Add an override log entry
  const { data: admin } = await supabase.from('users').select('name').eq('id', adminId).single();
  await supabase.from('approval_logs').insert({
    expense_id: expenseId,
    approver_id: adminId,
    approver_name: admin?.name || 'Admin',
    approver_role: 'Admin Override',
    action: action,
    comments: `[ADMIN OVERRIDE] ${comments}`,
    sequence: 999,
    action_date: new Date().toISOString()
  });

  await supabase.from('expenses').update({ status: action }).eq('id', expenseId);
  return { ...expense, status: action };
};

const initializeApproval = async (expense) => {
  // Use converted_amount (company currency) for threshold matching
  const amountForThreshold = expense.converted_amount || expense.amount;

  // Find matching rule by threshold — pick the most specific active rule
  const { data: rules } = await supabase
    .from('approval_rules')
    .select('*')
    .eq('company_id', expense.company_id)
    .eq('is_active', true)
    .lte('min_amount', amountForThreshold)
    .gte('max_amount', amountForThreshold)
    .order('min_amount', { ascending: false });

  // Fall back to any active rule if no threshold match
  let rule = rules?.[0] || null;
  if (!rule) {
    const { data: fallbackRule } = await supabase
      .from('approval_rules')
      .select('*')
      .eq('company_id', expense.company_id)
      .eq('is_active', true)
      .single();
    rule = fallbackRule;
  }

  if (!rule) {
    // No approval rule — auto-approve
    await supabase.from('expenses').update({ status: 'approved', submitted_at: new Date().toISOString() }).eq('id', expense.id);
    return { ...expense, status: 'approved' };
  }

  const approvalLogs = [];
  let sequence = 0;

  // Step 0: Manager approval if enabled
  if (rule.is_manager_approver) {
    const { data: employee } = await supabase
      .from('users').select('manager_id').eq('id', expense.employee_id).single();

    if (employee?.manager_id) {
      const { data: manager } = await supabase
        .from('users').select('id, name').eq('id', employee.manager_id).single();

      if (manager) {
        approvalLogs.push({
          expense_id: expense.id,
          approver_id: manager.id,
          approver_name: manager.name,
          approver_role: 'Manager',
          action: 'pending',
          sequence: sequence++,
          comments: ''
        });
      }
    }
  }

  // Add configured approval steps
  const { data: steps } = await supabase
    .from('approval_steps')
    .select('*')
    .eq('rule_id', rule.id)
    .order('sequence', { ascending: true });

  for (const step of (steps || [])) {
    const { data: approver } = await supabase
      .from('users').select('id, name').eq('id', step.approver_id).single();

    approvalLogs.push({
      expense_id: expense.id,
      approver_id: step.approver_id,
      approver_name: approver?.name || step.approver_name || '',
      approver_role: step.role || '',
      action: 'pending',
      sequence: sequence++,
      comments: ''
    });
  }

  // Insert approval logs
  if (approvalLogs.length > 0) {
    await supabase.from('approval_logs').insert(approvalLogs);
  }

  // Update expense status
  await supabase.from('expenses').update({
    status: 'submitted',
    current_approval_step: 0,
    submitted_at: new Date().toISOString()
  }).eq('id', expense.id);

  return { ...expense, status: 'submitted', approvalLog: approvalLogs };
};

/**
 * Process an approval/rejection action.
 */
const processApproval = async (expenseId, approverId, action, comments = '') => {
  const { data: expense } = await supabase
    .from('expenses').select('*').eq('id', expenseId).single();

  if (!expense) throw new Error('Expense not found');
  if (!['submitted', 'in_review'].includes(expense.status)) {
    throw new Error('Expense is not pending approval');
  }

  // Find the approver's pending entry
  const { data: logs } = await supabase
    .from('approval_logs')
    .select('*')
    .eq('expense_id', expenseId)
    .eq('approver_id', approverId)
    .eq('action', 'pending');

  const logEntry = logs?.[0];
  if (!logEntry) throw new Error('You are not authorized to approve this expense or already processed');

  // Update the log entry
  await supabase.from('approval_logs').update({
    action,
    comments,
    action_date: new Date().toISOString()
  }).eq('id', logEntry.id);

  if (action === 'rejected') {
    await supabase.from('expenses').update({ status: 'rejected' }).eq('id', expenseId);
    return { ...expense, status: 'rejected' };
  }

  // Get rule for this company
  const { data: rule } = await supabase
    .from('approval_rules')
    .select('*')
    .eq('company_id', expense.company_id)
    .eq('is_active', true)
    .single();

  // Get all logs for this expense
  const { data: allLogs } = await supabase
    .from('approval_logs')
    .select('*')
    .eq('expense_id', expenseId)
    .order('sequence', { ascending: true });

  if (!rule) {
    const allApproved = (allLogs || []).every(l => l.action === 'approved');
    const newStatus = allApproved ? 'approved' : 'in_review';
    await supabase.from('expenses').update({ status: newStatus }).eq('id', expenseId);
    return { ...expense, status: newStatus };
  }

  let newStatus;

  switch (rule.rule_type) {
    case 'sequential':
      newStatus = handleSequential(allLogs);
      break;
    case 'percentage':
      newStatus = await handlePercentage(allLogs, rule, approverId);
      break;
    case 'hybrid':
      newStatus = await handleHybrid(allLogs, rule, approverId);
      break;
    default:
      newStatus = handleSequential(allLogs);
  }

  await supabase.from('expenses').update({ status: newStatus }).eq('id', expenseId);
  return { ...expense, status: newStatus };
};

const handleSequential = (allLogs) => {
  const pending = (allLogs || []).filter(l => l.action === 'pending');
  return pending.length === 0 ? 'approved' : 'in_review';
};

const handlePercentage = async (allLogs, rule, approverId) => {
  // Check auto-approver
  const { data: autoApprovers } = await supabase
    .from('auto_approvers').select('user_id').eq('rule_id', rule.id);

  if (autoApprovers?.some(a => a.user_id === approverId)) {
    return 'approved';
  }

  const total = (allLogs || []).length;
  const approvedCount = (allLogs || []).filter(l => l.action === 'approved').length;
  const rejectedCount = (allLogs || []).filter(l => l.action === 'rejected').length;
  const approvalPercent = (approvedCount / total) * 100;

  if (approvalPercent >= rule.min_approval_percent) return 'approved';
  if (approvedCount + (total - approvedCount - rejectedCount) < Math.ceil(total * rule.min_approval_percent / 100)) return 'rejected';
  return 'in_review';
};

const handleHybrid = async (allLogs, rule, approverId) => {
  // Check auto-approver first
  const { data: autoApprovers } = await supabase
    .from('auto_approvers').select('user_id').eq('rule_id', rule.id);

  if (autoApprovers?.some(a => a.user_id === approverId)) return 'approved';

  // Check percentage
  const total = (allLogs || []).length;
  const approvedCount = (allLogs || []).filter(l => l.action === 'approved').length;
  if ((approvedCount / total) * 100 >= rule.min_approval_percent) return 'approved';

  // Fall back to sequential
  return handleSequential(allLogs);
};

/**
 * Get pending approvals for a specific user.
 */
const getPendingApprovals = async (userId, companyId) => {
  // Get all pending approval logs for this user
  const { data: pendingLogs } = await supabase
    .from('approval_logs')
    .select('expense_id, sequence')
    .eq('approver_id', userId)
    .eq('action', 'pending');

  if (!pendingLogs || pendingLogs.length === 0) return [];

  const expenseIds = [...new Set(pendingLogs.map(l => l.expense_id))];

  // Get the expenses
  const { data: expenses } = await supabase
    .from('expenses')
    .select('*')
    .in('id', expenseIds)
    .in('status', ['submitted', 'in_review'])
    .eq('company_id', companyId)
    .order('submitted_at', { ascending: false });

  if (!expenses || expenses.length === 0) return [];

  // Get employee info
  const empIds = [...new Set(expenses.map(e => e.employee_id))];
  const { data: emps } = await supabase.from('users').select('id, name, email').in('id', empIds);
  const empMap = {};
  (emps || []).forEach(e => { empMap[e.id] = e; });

  // Filter: only show if no earlier step is still pending
  const result = [];
  for (const exp of expenses) {
    const { data: allLogs } = await supabase
      .from('approval_logs')
      .select('*')
      .eq('expense_id', exp.id)
      .order('sequence', { ascending: true });

    const myLog = (allLogs || []).find(l => l.approver_id === userId && l.action === 'pending');
    if (!myLog) continue;

    const earlierPending = (allLogs || []).find(l => l.sequence < myLog.sequence && l.action === 'pending');
    if (earlierPending) continue;

    result.push({
      ...exp, _id: exp.id,
      employeeId: empMap[exp.employee_id] || { name: 'Unknown' },
      convertedAmount: exp.converted_amount,
      companyCurrency: exp.company_currency,
      merchantName: exp.merchant_name
    });
  }

  return result;
};

module.exports = { initializeApproval, processApproval, getPendingApprovals, overrideApproval };
