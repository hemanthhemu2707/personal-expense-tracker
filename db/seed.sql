-- ============================================================================
-- INITIAL MASTER LOOKUP SEED SCRIPT
-- Seeds only essential system payment methods and categories (zero dummy records)
-- ============================================================================

-- 1. Payment Methods
IF NOT EXISTS (SELECT 1 FROM PaymentMethods WHERE Name = 'UPI')
    INSERT INTO PaymentMethods (Name) VALUES ('UPI');
IF NOT EXISTS (SELECT 1 FROM PaymentMethods WHERE Name = 'Cash')
    INSERT INTO PaymentMethods (Name) VALUES ('Cash');
IF NOT EXISTS (SELECT 1 FROM PaymentMethods WHERE Name = 'Credit Card')
    INSERT INTO PaymentMethods (Name) VALUES ('Credit Card');
IF NOT EXISTS (SELECT 1 FROM PaymentMethods WHERE Name = 'Debit Card')
    INSERT INTO PaymentMethods (Name) VALUES ('Debit Card');
IF NOT EXISTS (SELECT 1 FROM PaymentMethods WHERE Name = 'Net Banking')
    INSERT INTO PaymentMethods (Name) VALUES ('Net Banking');

-- 2. Expense & Debt Categories
MERGE ExpenseCategories AS target
USING (VALUES
    (N'Food', N'🍔', N'Expense'),
    (N'Tea/Coffee', N'☕', N'Expense'),
    (N'Petrol', N'⛽', N'Expense'),
    (N'Travel', N'🚗', N'Expense'),
    (N'Home Expenses', N'🏠', N'Expense'),
    (N'Family Maintenance', N'👨‍👩‍👧', N'Expense'),
    (N'Shopping', N'🛍️', N'Expense'),
    (N'Medical', N'🏥', N'Expense'),
    (N'Mobile/Internet', N'📱', N'Expense'),
    (N'Entertainment', N'🎬', N'Expense'),
    (N'Personal', N'👤', N'Expense'),
    (N'Loan EMI', N'💳', N'Debt'),
    (N'Credit Card Repayment', N'💳', N'Transfer'),
    (N'Gold Loan Interest', N'💰', N'Debt'),
    (N'Personal Debt Repayment', N'🤝', N'Debt'),
    (N'Other', N'📦', N'Expense')
) AS source (Name, Icon, Type)
ON target.Name = source.Name
WHEN NOT MATCHED THEN
    INSERT (Name, Icon, Type, IsActive)
    VALUES (source.Name, source.Icon, source.Type, 1);
