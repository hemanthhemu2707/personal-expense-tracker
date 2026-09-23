-- ====================================================================
-- MSSQL Database Schema for Personal Expense Tracker App
-- Microsoft SQL Server 2016+ Compatible
-- ====================================================================

IF NOT EXISTS (SELECT * FROM sys.databases WHERE name = N'ExpenseTrackerDB')
BEGIN
    CREATE DATABASE ExpenseTrackerDB;
END
GO

USE ExpenseTrackerDB;
GO

-- 1. Categories Table
IF NOT EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[Categories]') AND type in (N'U'))
BEGIN
    CREATE TABLE Categories (
        CategoryID INT IDENTITY(1,1) PRIMARY KEY,
        Name NVARCHAR(100) NOT NULL UNIQUE,
        Icon NVARCHAR(50) NOT NULL,
        ColorHex NVARCHAR(20) NOT NULL,
        Type NVARCHAR(20) CHECK (Type IN ('Expense', 'Income', 'Both')),
        CreatedAt DATETIME2 DEFAULT GETDATE()
    );
END
GO

-- Insert Default Categories
IF NOT EXISTS (SELECT * FROM Categories)
BEGIN
    INSERT INTO Categories (Name, Icon, ColorHex, Type) VALUES
    ('Food & Dining', 'utensils', '#F87171', 'Expense'),
    ('Transport & Gas', 'car', '#FBBF24', 'Expense'),
    ('Shopping & Tech', 'bag-handle', '#C084FC', 'Expense'),
    ('Bills & Utilities', 'flash', '#818CF8', 'Expense'),
    ('Entertainment', 'film', '#F472B6', 'Expense'),
    ('Salary & Bonus', 'wallet', '#34D399', 'Income'),
    ('Freelance / Side Business', 'cash', '#6EE7B7', 'Income');
END
GO

-- 2. Transactions Table
IF NOT EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[Transactions]') AND type in (N'U'))
BEGIN
    CREATE TABLE Transactions (
        TransactionID INT IDENTITY(1,1) PRIMARY KEY,
        Title NVARCHAR(200) NOT NULL,
        Amount DECIMAL(18, 2) NOT NULL,
        Type NVARCHAR(20) CHECK (Type IN ('Expense', 'Income')),
        CategoryID INT FOREIGN KEY REFERENCES Categories(CategoryID),
        PaymentMode NVARCHAR(50) DEFAULT 'Card',
        TransactionDate DATETIME2 NOT NULL DEFAULT GETDATE(),
        Note NVARCHAR(MAX) NULL,
        CreatedAt DATETIME2 DEFAULT GETDATE()
    );
END
GO

-- 3. Monthly Budgets Table
IF NOT EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[Budgets]') AND type in (N'U'))
BEGIN
    CREATE TABLE Budgets (
        BudgetID INT IDENTITY(1,1) PRIMARY KEY,
        MonthYear NVARCHAR(7) NOT NULL, -- Format: YYYY-MM
        LimitAmount DECIMAL(18, 2) NOT NULL,
        CreatedAt DATETIME2 DEFAULT GETDATE()
    );
END
GO

-- 4. Bill Reminders & Push Notifications Table
IF NOT EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[Reminders]') AND type in (N'U'))
BEGIN
    CREATE TABLE Reminders (
        ReminderID INT IDENTITY(1,1) PRIMARY KEY,
        Title NVARCHAR(200) NOT NULL,
        Amount DECIMAL(18, 2) NOT NULL,
        DueDate DATETIME2 NOT NULL,
        IsRecurring BIT DEFAULT 1,
        RecurringFrequency NVARCHAR(50) DEFAULT 'Monthly', -- Monthly, Weekly, Daily
        IsActive BIT DEFAULT 1,
        LastNotified DATETIME2 NULL,
        CreatedAt DATETIME2 DEFAULT GETDATE()
    );
END
GO

-- 5. Loans, Debts & Liabilities Table
IF NOT EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[LoansAndDebts]') AND type in (N'U'))
BEGIN
    CREATE TABLE LoansAndDebts (
        LoanID INT IDENTITY(1,1) PRIMARY KEY,
        Title NVARCHAR(200) NOT NULL,
        Type NVARCHAR(50) CHECK (Type IN ('Bank Loan', 'Credit Card', 'Lent to Friend', 'Borrowed from Friend')),
        TotalAmount DECIMAL(18, 2) NOT NULL DEFAULT 0.0,
        MonthlyEMI DECIMAL(18, 2) NOT NULL DEFAULT 0.0,
        OutstandingBalance DECIMAL(18, 2) NOT NULL DEFAULT 0.0,
        DueDate NVARCHAR(100) NULL,
        IsPaidThisMonth BIT DEFAULT 0,
        CreatedAt DATETIME2 DEFAULT GETDATE()
    );
END
GO

-- 6. Multiple Income Sources Table
IF NOT EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[IncomeSources]') AND type in (N'U'))
BEGIN
    CREATE TABLE IncomeSources (
        IncomeID INT IDENTITY(1,1) PRIMARY KEY,
        Title NVARCHAR(200) NOT NULL,
        Amount DECIMAL(18, 2) NOT NULL,
        ExpectedWindow NVARCHAR(100) DEFAULT '1st - 5th of month',
        IsCreditedThisMonth BIT DEFAULT 0,
        CreatedAt DATETIME2 DEFAULT GETDATE()
    );
END
GO

-- Useful Indexing for fast app queries
CREATE NONCLUSTERED INDEX IX_Transactions_Date ON Transactions(TransactionDate DESC);
CREATE NONCLUSTERED INDEX IX_Transactions_Category ON Transactions(CategoryID);
GO

SELECT 'MSSQL Schema Created Successfully for ExpenseTrackerDB!' AS Status;

