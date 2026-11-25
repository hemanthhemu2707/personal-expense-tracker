-- ============================================================================
-- PERSONAL EXPENSE TRACKER & DEBT MANAGER
-- Production PostgreSQL Database Schema
-- Strict Financial Decimal Precision NUMERIC(18, 2)
-- ============================================================================

-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150),
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    monthly_income NUMERIC(18, 2) NOT NULL DEFAULT 98000.00,
    salary_day INT NOT NULL DEFAULT 2,
    daily_budget_mode VARCHAR(20) NOT NULL DEFAULT 'custom',
    custom_daily_target NUMERIC(18, 2) NOT NULL DEFAULT 700.00,
    target_savings NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Expense Categories
CREATE TABLE IF NOT EXISTS expense_categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE,
    icon VARCHAR(50) NOT NULL,
    type VARCHAR(20) NOT NULL DEFAULT 'Expense', -- 'Expense', 'Debt', 'Transfer'
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- 3. Payment Methods
CREATE TABLE IF NOT EXISTS payment_methods (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE
);

-- 4. Bank Accounts
CREATE TABLE IF NOT EXISTS bank_accounts (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    bank_name VARCHAR(100) NOT NULL,
    account_type VARCHAR(50) NOT NULL DEFAULT 'Savings',
    current_balance NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    is_primary_salary BOOLEAN NOT NULL DEFAULT FALSE,
    account_number_masked VARCHAR(30),
    last_updated DATE DEFAULT CURRENT_DATE
);

-- 5. Expenses
CREATE TABLE IF NOT EXISTS expenses (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount NUMERIC(18, 2) NOT NULL,
    category_id INT NOT NULL REFERENCES expense_categories(id),
    payment_method_id INT NOT NULL REFERENCES payment_methods(id),
    bank_account_id INT REFERENCES bank_accounts(id) ON DELETE SET NULL,
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
    description VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- 6. Loans & Borrowings / Lent Monies
CREATE TABLE IF NOT EXISTS loans (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    loan_name VARCHAR(100) NOT NULL,
    loan_type VARCHAR(50) NOT NULL DEFAULT 'Bank Loan',
    direction VARCHAR(20) NOT NULL DEFAULT 'BORROWED', -- 'BORROWED' | 'LENT'
    original_principal NUMERIC(18, 2) NOT NULL,
    interest_rate_annual NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    tenure_months INT,
    current_outstanding NUMERIC(18, 2) NOT NULL,
    monthly_emi NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    start_date DATE,
    maturity_date DATE,
    due_date DATE,
    emi_day_of_month INT DEFAULT 5,
    is_emi_active BOOLEAN NOT NULL DEFAULT TRUE,
    borrower_name VARCHAR(150),
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- 7. Loan Repayments
CREATE TABLE IF NOT EXISTS loan_repayments (
    id SERIAL PRIMARY KEY,
    loan_id INT NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    total_paid NUMERIC(18, 2) NOT NULL,
    principal_component NUMERIC(18, 2) NOT NULL,
    interest_component NUMERIC(18, 2) NOT NULL,
    repayment_type VARCHAR(50) NOT NULL DEFAULT 'Monthly EMI',
    is_acknowledged BOOLEAN DEFAULT FALSE,
    acknowledged_at TIMESTAMPTZ,
    notes TEXT
);

-- 8. Monthly Budgets
CREATE TABLE IF NOT EXISTS monthly_budgets (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    month_year VARCHAR(7) NOT NULL, -- 'YYYY-MM'
    category_id INT NOT NULL REFERENCES expense_categories(id),
    allocated_limit NUMERIC(18, 2) NOT NULL,
    CONSTRAINT uq_user_month_category UNIQUE (user_id, month_year, category_id)
);

-- 9. Savings Accounts / Goals
CREATE TABLE IF NOT EXISTS savings_accounts (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    account_type VARCHAR(50) NOT NULL,
    target_amount NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    current_amount NUMERIC(18, 2) NOT NULL DEFAULT 0.00
);

-- 10. Bank Transactions Ledger
CREATE TABLE IF NOT EXISTS bank_transactions (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    bank_account_id INT NOT NULL REFERENCES bank_accounts(id) ON DELETE CASCADE,
    transaction_type VARCHAR(20) NOT NULL, -- 'CREDIT' | 'DEBIT' | 'TRANSFER'
    amount NUMERIC(18, 2) NOT NULL,
    source_or_recipient VARCHAR(150),
    category VARCHAR(100),
    transaction_date DATE DEFAULT CURRENT_DATE,
    notes VARCHAR(255),
    balance_after NUMERIC(18, 2),
    description VARCHAR(255),
    reference_id VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Email Notification Configurations
CREATE TABLE IF NOT EXISTS email_notification_configs (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    recipient_email VARCHAR(150) NOT NULL,
    daily_digest_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    daily_digest_time VARCHAR(10) NOT NULL DEFAULT '21:00',
    budget_breach_alert BOOLEAN NOT NULL DEFAULT TRUE,
    emi_reminders BOOLEAN NOT NULL DEFAULT TRUE,
    emi_days_before INT NOT NULL DEFAULT 2,
    lent_due_reminders BOOLEAN NOT NULL DEFAULT TRUE,
    payment_acknowledgements BOOLEAN NOT NULL DEFAULT TRUE,
    smtp_host VARCHAR(150),
    smtp_port INT DEFAULT 587,
    smtp_user VARCHAR(150),
    smtp_password VARCHAR(255),
    sender_name VARCHAR(100) DEFAULT 'FinTracker Alerts',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Email Notification Logs
CREATE TABLE IF NOT EXISTS email_notification_logs (
    id VARCHAR(60) PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    trigger_type VARCHAR(50) NOT NULL,
    recipient VARCHAR(150) NOT NULL,
    subject VARCHAR(255) NOT NULL,
    status VARCHAR(20) NOT NULL,
    error_message TEXT,
    sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. User Vault Documents
CREATE TABLE IF NOT EXISTS user_documents (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    original_file_name VARCHAR(255) NOT NULL,
    file_type VARCHAR(100) NOT NULL,
    file_size INT NOT NULL,
    file_data TEXT NOT NULL,
    folder_name VARCHAR(100) NOT NULL DEFAULT 'General',
    category VARCHAR(100) NOT NULL DEFAULT 'Other',
    notes TEXT,
    tags VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ
);

-- ============================================================================
-- HIGH-PERFORMANCE INDEXES & TEXT SEARCH EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Expenses Composite & Partial Indexes
CREATE INDEX IF NOT EXISTS ix_expenses_user_active_date ON expenses (user_id, is_active, expense_date DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS ix_expenses_bank_account ON expenses (bank_account_id) WHERE bank_account_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_expenses_category_date ON expenses (category_id, expense_date DESC);
CREATE INDEX IF NOT EXISTS ix_expenses_payment_method ON expenses (payment_method_id);
CREATE INDEX IF NOT EXISTS ix_expenses_description_trgm ON expenses USING gin (description gin_trgm_ops);

-- Bank Accounts & Transactions
CREATE INDEX IF NOT EXISTS ix_bank_accounts_user_primary ON bank_accounts (user_id, is_primary_salary DESC, id ASC);
CREATE INDEX IF NOT EXISTS ix_bank_transactions_account_date ON bank_transactions (bank_account_id, transaction_date DESC);
CREATE INDEX IF NOT EXISTS ix_bank_transactions_user_date ON bank_transactions (user_id, transaction_date DESC);

-- Loans & Debt Recovery
CREATE INDEX IF NOT EXISTS ix_loans_user_active_direction ON loans (user_id, direction, due_date ASC) WHERE is_active = 1;
CREATE INDEX IF NOT EXISTS ix_loan_repayments_loan_date ON loan_repayments (loan_id, payment_date DESC, total_paid);

-- Budget & Vault
CREATE INDEX IF NOT EXISTS ix_monthly_budgets_user_month ON monthly_budgets (user_id, month_year);
CREATE INDEX IF NOT EXISTS ix_user_documents_user_category ON user_documents (user_id, category, created_at DESC);
CREATE INDEX IF NOT EXISTS ix_user_documents_title_trgm ON user_documents USING gin (title gin_trgm_ops);
