-- =============================================
-- ReimburseFlow — Additional Migration
-- Run this in Supabase SQL Editor AFTER the main migration
-- =============================================

-- Add threshold fields to approval_rules for amount-based rule selection
ALTER TABLE approval_rules ADD COLUMN IF NOT EXISTS min_amount NUMERIC DEFAULT 0;
ALTER TABLE approval_rules ADD COLUMN IF NOT EXISTS max_amount NUMERIC DEFAULT 999999999;
