import { sql } from 'drizzle-orm';
import { pgView, text, numeric, boolean, timestamp, uuid, smallint } from 'drizzle-orm/pg-core';

export const vFlatTransactions = pgView('v_flat_transactions', {
  journal_id: uuid('journal_id'),
  journal_date: text('journal_date'),
  journal_description: text('journal_description'),
  status: text('status'),
  fiscal_period: text('fiscal_period'),
  source_type: text('source_type'),
  created_by: text('created_by'),
  line_id: uuid('line_id'),
  line_no: smallint('line_no'),
  account_code: text('account_code'),
  account_name: text('account_name'),
  account_type: text('account_type'),
  amount: numeric('amount'),
  currency: text('currency'),
  line_description: text('line_description'),
  tax_code: text('tax_code'),
  tax_name: text('tax_name'),
  ai_suggested: boolean('ai_suggested'),
  ai_confidence: numeric('ai_confidence'),
  created_at: timestamp('created_at'),
}).as(sql`
  SELECT
    j.journal_id,
    j.journal_date,
    j.description AS journal_description,
    j.status,
    j.fiscal_period,
    j.source_type,
    j.created_by,
    jl.line_id,
    jl.line_no,
    a.account_code,
    a.account_name,
    a.account_type,
    jl.amount,
    jl.currency,
    jl.description AS line_description,
    tc.tax_code,
    tc.tax_name,
    jl.ai_suggested,
    jl.ai_confidence,
    j.created_at
  FROM journals j
  INNER JOIN journal_lines jl ON jl.journal_id = j.journal_id
  INNER JOIN accounts a ON a.account_id = jl.account_id
  LEFT JOIN tax_classes tc ON tc.tax_class_id = jl.tax_class_id
`);

export const vAiSafeTransactions = pgView('v_ai_safe_transactions', {
  journal_id: uuid('journal_id'),
  journal_date: text('journal_date'),
  journal_description: text('journal_description'),
  status: text('status'),
  fiscal_period: text('fiscal_period'),
  source_type: text('source_type'),
  line_id: uuid('line_id'),
  line_no: smallint('line_no'),
  account_code: text('account_code'),
  account_name: text('account_name'),
  account_type: text('account_type'),
  amount: numeric('amount'),
  currency: text('currency'),
  line_description: text('line_description'),
  tax_code: text('tax_code'),
  ai_suggested: boolean('ai_suggested'),
  ai_confidence: numeric('ai_confidence'),
  created_at: timestamp('created_at'),
}).as(sql`
  SELECT
    j.journal_id,
    j.journal_date,
    j.description AS journal_description,
    j.status,
    j.fiscal_period,
    j.source_type,
    jl.line_id,
    jl.line_no,
    a.account_code,
    a.account_name,
    a.account_type,
    jl.amount,
    jl.currency,
    jl.description AS line_description,
    tc.tax_code,
    jl.ai_suggested,
    jl.ai_confidence,
    j.created_at
  FROM journals j
  INNER JOIN journal_lines jl ON jl.journal_id = j.journal_id
  INNER JOIN accounts a ON a.account_id = jl.account_id
  LEFT JOIN tax_classes tc ON tc.tax_class_id = jl.tax_class_id
  WHERE j.status IN ('confirmed', 'reversed')
`);

export const vAccountBalances = pgView('v_account_balances', {
  account_id: uuid('account_id'),
  account_code: text('account_code'),
  account_name: text('account_name'),
  account_type: text('account_type'),
  total_debit: numeric('total_debit'),
  total_credit: numeric('total_credit'),
  balance: numeric('balance'),
}).as(sql`
  SELECT
    a.account_id,
    a.account_code,
    a.account_name,
    a.account_type,
    COALESCE(SUM(CASE WHEN jl.amount > 0 THEN jl.amount ELSE 0 END), 0) AS total_debit,
    COALESCE(SUM(CASE WHEN jl.amount < 0 THEN ABS(jl.amount) ELSE 0 END), 0) AS total_credit,
    COALESCE(SUM(jl.amount), 0) AS balance
  FROM accounts a
  LEFT JOIN journal_lines jl ON jl.account_id = a.account_id
    AND jl.journal_id IN (SELECT journal_id FROM journals WHERE status = 'confirmed')
  GROUP BY a.account_id, a.account_code, a.account_name, a.account_type
`);

export const vTrialBalance = pgView('v_trial_balance', {
  account_id: uuid('account_id'),
  account_code: text('account_code'),
  account_name: text('account_name'),
  account_type: text('account_type'),
  parent_account_id: uuid('parent_account_id'),
  debit_total: numeric('debit_total'),
  credit_total: numeric('credit_total'),
  closing_balance: numeric('closing_balance'),
}).as(sql`
  SELECT
    a.account_id,
    a.account_code,
    a.account_name,
    a.account_type,
    a.parent_account_id,
    COALESCE(SUM(CASE WHEN jl.amount > 0 THEN jl.amount ELSE 0 END), 0) AS debit_total,
    COALESCE(SUM(CASE WHEN jl.amount < 0 THEN ABS(jl.amount) ELSE 0 END), 0) AS credit_total,
    COALESCE(SUM(jl.amount), 0) AS closing_balance
  FROM accounts a
  LEFT JOIN journal_lines jl ON jl.account_id = a.account_id
    AND jl.journal_id IN (SELECT journal_id FROM journals WHERE status = 'confirmed')
  GROUP BY a.account_id, a.account_code, a.account_name, a.account_type, a.parent_account_id
`);
