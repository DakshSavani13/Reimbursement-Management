-- =============================================
-- ReimburseFlow — Supabase Migration
-- Run this in Supabase SQL Editor (Dashboard → SQL Editor → New Query)
-- =============================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==================== COMPANIES ====================
CREATE TABLE IF NOT EXISTS companies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  country TEXT NOT NULL,
  currency TEXT NOT NULL,
  currency_symbol TEXT DEFAULT '',
  admin_id UUID,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==================== USERS ====================
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'employee' CHECK (role IN ('admin', 'manager', 'employee')),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  manager_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add foreign key for companies.admin_id after users table exists
ALTER TABLE companies ADD CONSTRAINT fk_admin FOREIGN KEY (admin_id) REFERENCES users(id) ON DELETE SET NULL;

-- ==================== EXPENSES ====================
CREATE TABLE IF NOT EXISTS expenses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  employee_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  currency TEXT NOT NULL,
  converted_amount NUMERIC,
  company_currency TEXT DEFAULT '',
  category TEXT NOT NULL CHECK (category IN ('travel', 'meals', 'supplies', 'accommodation', 'transportation', 'entertainment', 'utilities', 'other')),
  description TEXT DEFAULT '',
  date DATE NOT NULL,
  merchant_name TEXT DEFAULT '',
  receipt_url TEXT DEFAULT '',
  status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'in_review', 'approved', 'rejected')),
  current_approval_step INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  submitted_at TIMESTAMPTZ
);

-- ==================== EXPENSE LINES ====================
CREATE TABLE IF NOT EXISTS expense_lines (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  expense_id UUID REFERENCES expenses(id) ON DELETE CASCADE NOT NULL,
  description TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  category TEXT DEFAULT 'other'
);

-- ==================== APPROVAL LOGS ====================
CREATE TABLE IF NOT EXISTS approval_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  expense_id UUID REFERENCES expenses(id) ON DELETE CASCADE NOT NULL,
  approver_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  approver_name TEXT DEFAULT '',
  approver_role TEXT DEFAULT '',
  action TEXT DEFAULT 'pending' CHECK (action IN ('approved', 'rejected', 'pending')),
  comments TEXT DEFAULT '',
  sequence INTEGER DEFAULT 0,
  action_date TIMESTAMPTZ
);

-- ==================== APPROVAL RULES ====================
CREATE TABLE IF NOT EXISTS approval_rules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  is_manager_approver BOOLEAN DEFAULT true,
  rule_type TEXT DEFAULT 'sequential' CHECK (rule_type IN ('sequential', 'percentage', 'hybrid')),
  min_approval_percent INTEGER DEFAULT 100 CHECK (min_approval_percent >= 0 AND min_approval_percent <= 100),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==================== APPROVAL STEPS ====================
CREATE TABLE IF NOT EXISTS approval_steps (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  rule_id UUID REFERENCES approval_rules(id) ON DELETE CASCADE NOT NULL,
  approver_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  approver_name TEXT DEFAULT '',
  role TEXT DEFAULT '',
  sequence INTEGER NOT NULL,
  is_required BOOLEAN DEFAULT false
);

-- ==================== AUTO APPROVERS ====================
CREATE TABLE IF NOT EXISTS auto_approvers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  rule_id UUID REFERENCES approval_rules(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL
);

-- ==================== INDEXES ====================
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_company ON users(company_id);
CREATE INDEX IF NOT EXISTS idx_expenses_employee ON expenses(employee_id);
CREATE INDEX IF NOT EXISTS idx_expenses_company ON expenses(company_id);
CREATE INDEX IF NOT EXISTS idx_expenses_status ON expenses(status);
CREATE INDEX IF NOT EXISTS idx_approval_logs_expense ON approval_logs(expense_id);
CREATE INDEX IF NOT EXISTS idx_approval_logs_approver ON approval_logs(approver_id);
CREATE INDEX IF NOT EXISTS idx_approval_rules_company ON approval_rules(company_id);
CREATE INDEX IF NOT EXISTS idx_approval_steps_rule ON approval_steps(rule_id);

-- ==================== RLS POLICIES (disabled for service key usage) ====================
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE expense_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE approval_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE approval_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE approval_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE auto_approvers ENABLE ROW LEVEL SECURITY;

-- Allow service key full access (bypass RLS)
CREATE POLICY "Service key full access" ON companies FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Service key full access" ON users FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Service key full access" ON expenses FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Service key full access" ON expense_lines FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Service key full access" ON approval_logs FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Service key full access" ON approval_rules FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Service key full access" ON approval_steps FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Service key full access" ON auto_approvers FOR ALL USING (true) WITH CHECK (true);
