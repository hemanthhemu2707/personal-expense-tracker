-- ============================================================================
-- PERSONAL EXPENSE TRACKER & DEBT MANAGER
-- Initial Master Lookup Seed Script for PostgreSQL
-- ============================================================================

-- 1. Payment Methods
INSERT INTO payment_methods (name) VALUES
    ('UPI'),
    ('Cash'),
    ('Credit Card'),
    ('Debit Card'),
    ('Net Banking')
ON CONFLICT (name) DO NOTHING;

-- 2. Expense & Debt Categories
INSERT INTO expense_categories (name, icon, type, is_active) VALUES
    ('Food', '🍔', 'Expense', TRUE),
    ('Tea/Coffee', '☕', 'Expense', TRUE),
    ('Petrol', '⛽', 'Expense', TRUE),
    ('Travel', '🚗', 'Expense', TRUE),
    ('Home Expenses', '🏠', 'Expense', TRUE),
    ('Family Maintenance', '👨‍👩‍👧', 'Expense', TRUE),
    ('Shopping', '🛍️', 'Expense', TRUE),
    ('Medical', '🏥', 'Expense', TRUE),
    ('Mobile/Internet', '📱', 'Expense', TRUE),
    ('Entertainment', '🎬', 'Expense', TRUE),
    ('Personal', '👤', 'Expense', TRUE),
    ('Loan EMI', '💳', 'Debt', TRUE),
    ('Credit Card Repayment', '💳', 'Transfer', TRUE),
    ('Gold Loan Interest', '💰', 'Debt', TRUE),
    ('Personal Debt Repayment', '🤝', 'Debt', TRUE),
    ('Other', '📦', 'Expense', TRUE)
ON CONFLICT (name) DO NOTHING;

-- 3. Default Demo / Primary User
INSERT INTO users (id, name, email, password_hash, monthly_income, salary_day, daily_budget_mode, custom_daily_target, target_savings) VALUES
    (1, 'Hemanth G', 'hemanthhemu2707@gmail.com', '$2a$10$AaFzZIIwIRsJKagPkKUIZentKH1ZRb0jSBNeJAzzeh5uvhIKLQeHK', 98000.00, 2, 'custom', 700.00, 0.00)
ON CONFLICT (email) DO NOTHING;

SELECT setval('users_id_seq', (SELECT MAX(id) FROM users));
SELECT setval('expense_categories_id_seq', (SELECT MAX(id) FROM expense_categories));
SELECT setval('payment_methods_id_seq', (SELECT MAX(id) FROM payment_methods));
