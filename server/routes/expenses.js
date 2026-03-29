const express = require('express');
const multer = require('multer');
const path = require('path');
const { supabase } = require('../config/db');
const { auth, authorize } = require('../middleware/auth');
const { convertCurrency } = require('../services/currencyService');
const { extractReceiptData } = require('../services/ocrService');
const { initializeApproval } = require('../services/approvalEngine');

const router = express.Router();

// Multer config for receipt upload
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '..', 'uploads')),
  filename: (req, file, cb) => cb(null, `receipt_${Date.now()}${path.extname(file.originalname)}`)
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp|bmp|pdf/;
    if (allowed.test(path.extname(file.originalname).toLowerCase()) && allowed.test(file.mimetype)) return cb(null, true);
    cb(new Error('Only image files are allowed'));
  }
});

// GET /api/expenses/stats/summary — Dashboard stats (MUST be before /:id)
router.get('/stats/summary', auth, async (req, res) => {
  try {
    const baseQuery = { company_id: req.user.company_id };
    if (req.user.role === 'employee') baseQuery.employee_id = req.user.id;

    const { data: allExpenses } = await supabase
      .from('expenses')
      .select('status, amount, converted_amount')
      .match(baseQuery);

    const expenses = allExpenses || [];
    const draft = expenses.filter(e => e.status === 'draft').length;
    const submitted = expenses.filter(e => e.status === 'submitted').length;
    const inReview = expenses.filter(e => e.status === 'in_review').length;
    const approved = expenses.filter(e => e.status === 'approved').length;
    const rejected = expenses.filter(e => e.status === 'rejected').length;

    const totalApprovedAmount = expenses.filter(e => e.status === 'approved')
      .reduce((sum, e) => sum + (e.converted_amount || e.amount), 0);
    const totalPendingAmount = expenses.filter(e => ['submitted', 'in_review'].includes(e.status))
      .reduce((sum, e) => sum + (e.converted_amount || e.amount), 0);

    res.json({
      draft, submitted, inReview, approved, rejected,
      totalApprovedAmount: Math.round(totalApprovedAmount * 100) / 100,
      totalPendingAmount: Math.round(totalPendingAmount * 100) / 100,
      total: expenses.length
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch stats' });
  }
});

// POST /api/expenses — Create new expense (draft)
router.post('/', auth, authorize('employee', 'admin', 'manager'), async (req, res) => {
  try {
    const { title, amount, currency, category, description, date, merchantName, expenseLines } = req.body;

    const { data: company } = await supabase
      .from('companies').select('currency').eq('id', req.user.company_id).single();

    let convertedAmount = null;
    if (currency !== company.currency) {
      convertedAmount = await convertCurrency(amount, currency, company.currency);
    } else {
      convertedAmount = amount;
    }

    const { data: expense, error } = await supabase
      .from('expenses')
      .insert({
        employee_id: req.user.id,
        company_id: req.user.company_id,
        title, amount, currency,
        converted_amount: convertedAmount,
        company_currency: company.currency,
        category, description, date,
        merchant_name: merchantName || '',
        status: 'draft'
      })
      .select()
      .single();

    if (error) throw error;

    // Insert expense lines if any
    if (expenseLines && expenseLines.length > 0) {
      await supabase.from('expense_lines').insert(
        expenseLines.map(line => ({ expense_id: expense.id, ...line }))
      );
    }

    // Return in frontend-compatible format
    res.status(201).json({
      message: 'Expense created',
      expense: {
        ...expense, _id: expense.id,
        employeeId: expense.employee_id, companyId: expense.company_id,
        convertedAmount: expense.converted_amount, companyCurrency: expense.company_currency,
        merchantName: expense.merchant_name
      }
    });
  } catch (error) {
    console.error('Create expense error:', error);
    res.status(500).json({ message: 'Failed to create expense' });
  }
});

// PUT /api/expenses/:id/submit — Submit expense for approval
router.put('/:id/submit', auth, async (req, res) => {
  try {
    const { data: expense, error } = await supabase
      .from('expenses')
      .select('*')
      .eq('id', req.params.id)
      .eq('employee_id', req.user.id)
      .eq('status', 'draft')
      .single();

    if (error || !expense) {
      return res.status(404).json({ message: 'Draft expense not found' });
    }

    const result = await initializeApproval(expense);
    res.json({ message: 'Expense submitted for approval', expense: result });
  } catch (error) {
    console.error('Submit expense error:', error);
    res.status(500).json({ message: 'Failed to submit expense' });
  }
});

// GET /api/expenses — List expenses for current user
router.get('/', auth, async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    let query = supabase
      .from('expenses')
      .select('*', { count: 'exact' })
      .eq('employee_id', req.user.id)
      .eq('company_id', req.user.company_id)
      .order('created_at', { ascending: false })
      .range((page - 1) * limit, page * limit - 1);

    if (status) query = query.eq('status', status);

    const { data: expenses, count, error } = await query;
    if (error) throw error;

    // Get employee info
    const { data: employee } = await supabase
      .from('users').select('id, name, email').eq('id', req.user.id).single();

    const formatted = (expenses || []).map(e => ({
      ...e, _id: e.id,
      employeeId: employee,
      companyId: e.company_id,
      convertedAmount: e.converted_amount,
      companyCurrency: e.company_currency,
      merchantName: e.merchant_name
    }));

    res.json({ expenses: formatted, total: count || 0, page: parseInt(page), pages: Math.ceil((count || 0) / limit) });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch expenses' });
  }
});

// GET /api/expenses/all — Admin/Manager view all company expenses
router.get('/all', auth, authorize('admin', 'manager'), async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    let query = supabase
      .from('expenses')
      .select('*', { count: 'exact' })
      .eq('company_id', req.user.company_id)
      .order('created_at', { ascending: false })
      .range((page - 1) * limit, page * limit - 1);

    if (status) query = query.eq('status', status);

    // Managers see only their team's expenses
    if (req.user.role === 'manager') {
      const { data: team } = await supabase
        .from('users').select('id').eq('manager_id', req.user.id);
      const teamIds = (team || []).map(t => t.id);
      if (teamIds.length > 0) query = query.in('employee_id', teamIds);
      else return res.json({ expenses: [], total: 0, page: 1, pages: 0 });
    }

    const { data: expenses, count, error } = await query;
    if (error) throw error;

    // Get employee info for all
    const empIds = [...new Set((expenses || []).map(e => e.employee_id))];
    let empMap = {};
    if (empIds.length > 0) {
      const { data: emps } = await supabase.from('users').select('id, name, email, role').in('id', empIds);
      (emps || []).forEach(e => { empMap[e.id] = e; });
    }

    const formatted = (expenses || []).map(e => ({
      ...e, _id: e.id,
      employeeId: empMap[e.employee_id] || { name: 'Unknown' },
      convertedAmount: e.converted_amount,
      companyCurrency: e.company_currency,
      merchantName: e.merchant_name
    }));

    res.json({ expenses: formatted, total: count || 0, page: parseInt(page), pages: Math.ceil((count || 0) / limit) });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch expenses' });
  }
});

// GET /api/expenses/:id — Get single expense detail
router.get('/:id', auth, async (req, res) => {
  try {
    const { data: expense, error } = await supabase
      .from('expenses')
      .select('*')
      .eq('id', req.params.id)
      .eq('company_id', req.user.company_id)
      .single();

    if (error || !expense) {
      return res.status(404).json({ message: 'Expense not found' });
    }

    // Get employee info
    const { data: employee } = await supabase
      .from('users').select('id, name, email, role').eq('id', expense.employee_id).single();

    // Get approval logs
    const { data: approvalLog } = await supabase
      .from('approval_logs')
      .select('*')
      .eq('expense_id', expense.id)
      .order('sequence', { ascending: true });

    // Get expense lines
    const { data: expenseLines } = await supabase
      .from('expense_lines')
      .select('*')
      .eq('expense_id', expense.id);

    res.json({
      ...expense, _id: expense.id,
      employeeId: employee,
      companyId: expense.company_id,
      convertedAmount: expense.converted_amount,
      companyCurrency: expense.company_currency,
      merchantName: expense.merchant_name,
      approvalLog: (approvalLog || []).map(l => ({
        ...l, approverId: l.approver_id, approverName: l.approver_name,
        approverRole: l.approver_role, actionDate: l.action_date
      })),
      expenseLines: expenseLines || []
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch expense' });
  }
});

// POST /api/expenses/ocr — Upload receipt and extract data via OCR
router.post('/ocr', auth, upload.single('receipt'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No receipt file uploaded' });
    const ocrData = await extractReceiptData(req.file.path);
    if (!ocrData) return res.status(422).json({ message: 'Could not extract data from receipt' });
    res.json({ message: 'Receipt processed successfully', data: ocrData, filePath: `/uploads/${req.file.filename}` });
  } catch (error) {
    console.error('OCR error:', error);
    res.status(500).json({ message: 'Failed to process receipt' });
  }
});

module.exports = router;
