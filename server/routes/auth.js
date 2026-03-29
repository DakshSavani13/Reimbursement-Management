const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { supabase } = require('../config/db');
const { auth } = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/signup — Creates company + admin user
router.post('/signup', async (req, res) => {
  try {
    const { name, email, password, companyName, country, currency, currencySymbol } = req.body;

    // Check if user already exists
    const { data: existing } = await supabase
      .from('users').select('id').eq('email', email.toLowerCase()).single();
    if (existing) {
      return res.status(400).json({ message: 'Email already registered' });
    }

    // Create company
    const { data: company, error: companyError } = await supabase
      .from('companies')
      .insert({
        name: companyName || `${name}'s Company`,
        country,
        currency,
        currency_symbol: currencySymbol || ''
      })
      .select()
      .single();

    if (companyError) throw companyError;

    // Hash password & create admin user
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const { data: user, error: userError } = await supabase
      .from('users')
      .insert({
        name,
        email: email.toLowerCase(),
        password: hashedPassword,
        role: 'admin',
        company_id: company.id
      })
      .select('id, name, email, role, company_id')
      .single();

    if (userError) throw userError;

    // Update company with admin reference
    await supabase.from('companies').update({ admin_id: user.id }).eq('id', company.id);

    // Generate token
    const token = jwt.sign(
      { userId: user.id, role: user.role, companyId: company.id },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      message: 'Signup successful',
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role, companyId: company.id },
      company: { id: company.id, name: company.name, country: company.country, currency: company.currency, currencySymbol: company.currency_symbol }
    });
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({ message: 'Server error during signup' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    const { data: user, error } = await supabase
      .from('users')
      .select('*')
      .eq('email', email.toLowerCase())
      .single();

    if (error || !user) {
      return res.status(400).json({ message: 'Invalid email or password' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid email or password' });
    }

    const { data: company } = await supabase
      .from('companies').select('*').eq('id', user.company_id).single();

    const token = jwt.sign(
      { userId: user.id, role: user.role, companyId: user.company_id },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role, companyId: user.company_id, managerId: user.manager_id },
      company: company ? { id: company.id, name: company.name, country: company.country, currency: company.currency, currencySymbol: company.currency_symbol } : null
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error during login' });
  }
});

// GET /api/auth/me
router.get('/me', auth, async (req, res) => {
  try {
    const { data: company } = await supabase
      .from('companies').select('*').eq('id', req.user.company_id).single();

    res.json({
      user: { id: req.user.id, name: req.user.name, email: req.user.email, role: req.user.role, companyId: req.user.company_id, managerId: req.user.manager_id },
      company: company ? { id: company.id, name: company.name, country: company.country, currency: company.currency, currencySymbol: company.currency_symbol } : null
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
