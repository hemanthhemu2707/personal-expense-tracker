-- ============================================================================
-- INITIAL SEED SCRIPT
-- Seeds default user, categories, payment methods, active debts & repayments
-- ============================================================================

-- 1. Default User (Password hash for 'Admin@123')
IF NOT EXISTS (SELECT 1 FROM Users WHERE Email = 'admin@expensetracker.local')
BEGIN
    INSERT INTO Users (Email, PasswordHash, MonthlyIncome)
    VALUES ('admin@expensetracker.local', '$2a$10$wT8mQzK2kE18xSgL4yQ3Ou7JzO7eA7/G5J4tC9L3IuUjN0yXl6L2S', 98000.00);
END;

DECLARE @AdminUserId INT = (SELECT TOP 1 Id FROM Users WHERE Email = 'admin@expensetracker.local');

-- 2. Payment Methods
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

-- 3. Categories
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

-- 4. Active Debts
-- 1) HDFC Personal Loan: Principal 5,78,000 | EMI 13,172 | ~13.07% Interest | 3 EMIs completed | Outstanding 5,57,145
IF NOT EXISTS (SELECT 1 FROM Loans WHERE UserId = @AdminUserId AND LoanName = N'HDFC Personal Loan')
BEGIN
    INSERT INTO Loans (UserId, LoanName, LoanType, OriginalPrincipal, InterestRateAnnual, TenureMonths, CurrentOutstanding, MonthlyEMI, StartDate, MaturityDate, IsActive)
    VALUES (@AdminUserId, N'HDFC Personal Loan', N'Bank Loan', 578000.00, 13.07, 60, 557145.00, 13172.00, '2026-07-01', '2031-06-01', 1);
END;

-- 2) Education Loan: Principal 2,25,000 | EMI 4,853 | 10.25% Interest | Paid 26,514 | Outstanding 1,86,792.59 | Maturity: 2032-03-10
IF NOT EXISTS (SELECT 1 FROM Loans WHERE UserId = @AdminUserId AND LoanName = N'Education Loan')
BEGIN
    INSERT INTO Loans (UserId, LoanName, LoanType, OriginalPrincipal, InterestRateAnnual, TenureMonths, CurrentOutstanding, MonthlyEMI, StartDate, MaturityDate, IsActive)
    VALUES (@AdminUserId, N'Education Loan', N'Bank Loan', 225000.00, 10.25, 72, 186792.59, 4853.00, '2024-03-10', '2032-03-10', 1);
END;

-- 3) Gold Loan: Outstanding 1,00,000 | Monthly Interest ~750
IF NOT EXISTS (SELECT 1 FROM Loans WHERE UserId = @AdminUserId AND LoanName = N'Gold Loan')
BEGIN
    INSERT INTO Loans (UserId, LoanName, LoanType, OriginalPrincipal, InterestRateAnnual, TenureMonths, CurrentOutstanding, MonthlyEMI, StartDate, MaturityDate, IsActive)
    VALUES (@AdminUserId, N'Gold Loan', N'Gold Loan', 100000.00, 9.00, 12, 100000.00, 750.00, '2026-01-01', '2027-01-01', 1);
END;

-- 4) Credit Card Outstanding: 42,000 | Monthly Payment ~8,000
IF NOT EXISTS (SELECT 1 FROM Loans WHERE UserId = @AdminUserId AND LoanName = N'Credit Card Outstanding')
BEGIN
    INSERT INTO Loans (UserId, LoanName, LoanType, OriginalPrincipal, InterestRateAnnual, TenureMonths, CurrentOutstanding, MonthlyEMI, StartDate, MaturityDate, IsActive)
    VALUES (@AdminUserId, N'Credit Card Outstanding', N'Credit Card', 42000.00, 0.00, 6, 42000.00, 8000.00, '2026-09-01', '2027-03-01', 1);
END;

-- 5) Personal Borrowing - Sinchu: 20,000 (0% Interest)
IF NOT EXISTS (SELECT 1 FROM Loans WHERE UserId = @AdminUserId AND LoanName = N'Personal Borrowing - Sinchu')
BEGIN
    INSERT INTO Loans (UserId, LoanName, LoanType, OriginalPrincipal, InterestRateAnnual, TenureMonths, CurrentOutstanding, MonthlyEMI, StartDate, MaturityDate, IsActive)
    VALUES (@AdminUserId, N'Personal Borrowing - Sinchu', N'Informal Borrowing', 20000.00, 0.00, 10, 20000.00, 2000.00, '2026-08-01', '2027-06-01', 1);
END;

-- 6) Personal Borrowing - Siddu: 50,000 (0% Interest)
IF NOT EXISTS (SELECT 1 FROM Loans WHERE UserId = @AdminUserId AND LoanName = N'Personal Borrowing - Siddu')
BEGIN
    INSERT INTO Loans (UserId, LoanName, LoanType, OriginalPrincipal, InterestRateAnnual, TenureMonths, CurrentOutstanding, MonthlyEMI, StartDate, MaturityDate, IsActive)
    VALUES (@AdminUserId, N'Personal Borrowing - Siddu', N'Informal Borrowing', 50000.00, 0.00, 10, 50000.00, 5000.00, '2026-08-01', '2027-06-01', 1);
END;

-- 5. Seed Repayments for HDFC (3 EMIs logged)
DECLARE @HdfcLoanId INT = (SELECT TOP 1 Id FROM Loans WHERE LoanName = N'HDFC Personal Loan' AND UserId = @AdminUserId);
IF @HdfcLoanId IS NOT NULL AND NOT EXISTS (SELECT 1 FROM LoanRepayments WHERE LoanId = @HdfcLoanId)
BEGIN
    INSERT INTO LoanRepayments (LoanId, PaymentDate, TotalPaid, PrincipalComponent, InterestComponent, RepaymentType)
    VALUES 
    (@HdfcLoanId, '2026-08-05', 13172.00, 6878.00, 6294.00, N'Monthly EMI'),
    (@HdfcLoanId, '2026-09-05', 13172.00, 6953.00, 6219.00, N'Monthly EMI'),
    (@HdfcLoanId, '2026-10-05', 13172.00, 7024.00, 6148.00, N'Monthly EMI');
END;

-- 6. Seed Savings Accounts
IF NOT EXISTS (SELECT 1 FROM SavingsAccounts WHERE UserId = @AdminUserId)
BEGIN
    INSERT INTO SavingsAccounts (UserId, AccountType, TargetAmount, CurrentAmount)
    VALUES 
    (@AdminUserId, N'Emergency Fund', 150000.00, 35000.00),
    (@AdminUserId, N'Debt Free Acceleration', 50000.00, 12000.00);
END;

-- 7. Seed Sample Expenses for the current month so charts are visually active
DECLARE @FoodCatId INT = (SELECT TOP 1 Id FROM ExpenseCategories WHERE Name = N'Food');
DECLARE @TeaCatId INT = (SELECT TOP 1 Id FROM ExpenseCategories WHERE Name = N'Tea/Coffee');
DECLARE @PetrolCatId INT = (SELECT TOP 1 Id FROM ExpenseCategories WHERE Name = N'Petrol');
DECLARE @ShoppingCatId INT = (SELECT TOP 1 Id FROM ExpenseCategories WHERE Name = N'Shopping');
DECLARE @UpiMethodId INT = (SELECT TOP 1 Id FROM PaymentMethods WHERE Name = N'UPI');
DECLARE @CashMethodId INT = (SELECT TOP 1 Id FROM PaymentMethods WHERE Name = N'Cash');

IF NOT EXISTS (SELECT 1 FROM Expenses WHERE UserId = @AdminUserId)
BEGIN
    INSERT INTO Expenses (UserId, Amount, CategoryId, PaymentMethodId, ExpenseDate, Description)
    VALUES
    (@AdminUserId, 40.00, @TeaCatId, @UpiMethodId, CAST(SYSUTCDATETIME() AS DATE), N'Morning Chai & biscuit'),
    (@AdminUserId, 300.00, @PetrolCatId, @UpiMethodId, CAST(SYSUTCDATETIME() AS DATE), N'Bike Petrol refill'),
    (@AdminUserId, 180.00, @FoodCatId, @UpiMethodId, DATEADD(DAY, -1, CAST(SYSUTCDATETIME() AS DATE)), N'Lunch thali'),
    (@AdminUserId, 650.00, @FoodCatId, @UpiMethodId, DATEADD(DAY, -2, CAST(SYSUTCDATETIME() AS DATE)), N'Weekly vegetables & fruits'),
    (@AdminUserId, 50.00, @TeaCatId, @CashMethodId, DATEADD(DAY, -3, CAST(SYSUTCDATETIME() AS DATE)), N'Evening coffee break'),
    (@AdminUserId, 1200.00, @ShoppingCatId, @UpiMethodId, DATEADD(DAY, -5, CAST(SYSUTCDATETIME() AS DATE)), N'Household grocery essentials');
END;
