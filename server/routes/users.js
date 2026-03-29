const express = require('express');
const bcrypt = require('bcryptjs');
const { supabase } = require('../config/db');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// GET /api/users — List all users in the company
router.get('/', auth, authorize('admin', 'manager'), async (req, res) => {
  try {
    const { data: users, error } = await supabase
      .from('users')
      .select('id, name, email, role, company_id, manager_id, created_at')
      .eq('company_id', req.user.company_id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    // Attach manager names
    const managerIds = [...new Set(users.filter(u => u.manager_id).map(u => u.manager_id))];
    let managersMap = {};
    if (managerIds.length > 0) {
      const { data: managers } = await supabase
        .from('users')
        .select('id, name, email, role')
        .in('id', managerIds);
      managers?.forEach(m => { managersMap[m.id] = m; });
    }

    const result = users.map(u => ({
      ...u,
      _id: u.id,
      companyId: u.company_id,
      managerId: u.manager_id ? managersMap[u.manager_id] || { _id: u.manager_id } : null
    }));

    res.json(result);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch users' });
  }
});

// GET /api/users/managers — List managers in the company
router.get('/managers', auth, authorize('admin'), async (req, res) => {
  try {
    const { data: managers, error } = await supabase
      .from('users')
      .select('id, name, email, role')
      .eq('company_id', req.user.company_id)
      .in('role', ['manager', 'admin']);

    if (error) throw error;
    res.json(managers.map(m => ({ ...m, _id: m.id })));
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch managers' });
  }
});

// POST /api/users — Admin creates employee or manager
router.post('/', auth, authorize('admin'), async (req, res) => {
  try {
    const { name, email, password, role, managerId } = req.body;

    const { data: existing } = await supabase
      .from('users').select('id').eq('email', email.toLowerCase()).single();
    if (existing) {
      return res.status(400).json({ message: 'Email already in use' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const { data: user, error } = await supabase
      .from('users')
      .insert({
        name,
        email: email.toLowerCase(),
        password: hashedPassword,
        role: role || 'employee',
        company_id: req.user.company_id,
        manager_id: managerId || null
      })
      .select('id, name, email, role, company_id, manager_id, created_at')
      .single();

    if (error) throw error;

    // Get manager info if assigned
    let managerInfo = null;
    if (user.manager_id) {
      const { data: mgr } = await supabase.from('users').select('id, name, email, role').eq('id', user.manager_id).single();
      managerInfo = mgr;
    }

    res.status(201).json({
      message: `${role || 'employee'} created successfully`,
      user: { ...user, _id: user.id, companyId: user.company_id, managerId: managerInfo },
      generatedPassword: password
    });
  } catch (error) {
    console.error('Create user error:', error);
    res.status(500).json({ message: 'Failed to create user' });
  }
});

// PUT /api/users/:id — Update user role or manager
router.put('/:id', auth, authorize('admin'), async (req, res) => {
  try {
    const { name, role, managerId } = req.body;
    const updates = {};
    if (name) updates.name = name;
    if (role) updates.role = role;
    if (managerId !== undefined) updates.manager_id = managerId || null;

    const { data: user, error } = await supabase
      .from('users')
      .update(updates)
      .eq('id', req.params.id)
      .eq('company_id', req.user.company_id)
      .select('id, name, email, role, company_id, manager_id')
      .single();

    if (error || !user) {
      return res.status(404).json({ message: 'User not found' });
    }

    let managerInfo = null;
    if (user.manager_id) {
      const { data: mgr } = await supabase.from('users').select('id, name, email, role').eq('id', user.manager_id).single();
      managerInfo = mgr;
    }

    res.json({ message: 'User updated', user: { ...user, _id: user.id, companyId: user.company_id, managerId: managerInfo } });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update user' });
  }
});

// DELETE /api/users/:id
router.delete('/:id', auth, authorize('admin'), async (req, res) => {
  try {
    // Don't allow deleting admins
    const { data: target } = await supabase.from('users').select('role').eq('id', req.params.id).single();
    if (!target || target.role === 'admin') {
      return res.status(404).json({ message: 'User not found or cannot delete admin' });
    }

    const { error } = await supabase
      .from('users')
      .delete()
      .eq('id', req.params.id)
      .eq('company_id', req.user.company_id);

    if (error) throw error;
    res.json({ message: 'User deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete user' });
  }
});

module.exports = router;
