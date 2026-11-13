-- ============================================================================
-- PERSONAL DAILY EXPENSE MANAGER & DEBT TRACKER
-- Production T-SQL Database Schema for Microsoft SQL Server (MSSQL)
-- Strict Financial Decimal Precision DECIMAL(18, 2)
-- ============================================================================

-- Create tables if not exists with Primary Keys, Foreign Keys, and Constraints

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Users')
BEGIN
    CREATE TABLE Users (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        Email NVARCHAR(150) NOT NULL UNIQUE,
        PasswordHash NVARCHAR(MAX) NOT NULL,
        MonthlyIncome DECIMAL(18,2) NOT NULL DEFAULT 98000.00,
        CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
END;

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'ExpenseCategories')
BEGIN
    CREATE TABLE ExpenseCategories (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        Name NVARCHAR(50) NOT NULL UNIQUE,
        Icon NVARCHAR(50) NOT NULL,
        Type NVARCHAR(20) NOT NULL, -- 'Expense', 'Debt', 'Transfer'
        IsActive BIT NOT NULL DEFAULT 1
    );
END;

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'PaymentMethods')
BEGIN
    CREATE TABLE PaymentMethods (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        Name NVARCHAR(50) NOT NULL UNIQUE
    );
END;

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Expenses')
BEGIN
    CREATE TABLE Expenses (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL FOREIGN KEY REFERENCES Users(Id) ON DELETE CASCADE,
        Amount DECIMAL(18,2) NOT NULL,
        CategoryId INT NOT NULL FOREIGN KEY REFERENCES ExpenseCategories(Id),
        PaymentMethodId INT NOT NULL FOREIGN KEY REFERENCES PaymentMethods(Id),
        ExpenseDate DATE NOT NULL,
        Description NVARCHAR(255) NULL,
        CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        IsActive BIT NOT NULL DEFAULT 1
    );
END;

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Loans')
BEGIN
    CREATE TABLE Loans (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL FOREIGN KEY REFERENCES Users(Id) ON DELETE CASCADE,
        LoanName NVARCHAR(100) NOT NULL,
        LoanType NVARCHAR(50) NOT NULL, -- 'Bank Loan', 'Credit Card', 'Gold Loan', 'Informal Borrowing'
        OriginalPrincipal DECIMAL(18,2) NOT NULL,
        InterestRateAnnual DECIMAL(5,2) NOT NULL DEFAULT 0.00,
        TenureMonths INT NULL,
        CurrentOutstanding DECIMAL(18,2) NOT NULL,
        MonthlyEMI DECIMAL(18,2) NOT NULL DEFAULT 0.00,
        StartDate DATE NULL,
        MaturityDate DATE NULL,
        IsActive BIT NOT NULL DEFAULT 1
    );
END;

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'LoanRepayments')
BEGIN
    CREATE TABLE LoanRepayments (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        LoanId INT NOT NULL FOREIGN KEY REFERENCES Loans(Id) ON DELETE CASCADE,
        PaymentDate DATE NOT NULL,
        TotalPaid DECIMAL(18,2) NOT NULL,
        PrincipalComponent DECIMAL(18,2) NOT NULL,
        InterestComponent DECIMAL(18,2) NOT NULL,
        RepaymentType NVARCHAR(30) NOT NULL -- 'Monthly EMI', 'Prepayment', 'Lump Sum', 'Interest Only'
    );
END;

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'MonthlyBudgets')
BEGIN
    CREATE TABLE MonthlyBudgets (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL FOREIGN KEY REFERENCES Users(Id) ON DELETE CASCADE,
        MonthYear VARCHAR(7) NOT NULL, -- 'YYYY-MM'
        CategoryId INT NOT NULL FOREIGN KEY REFERENCES ExpenseCategories(Id),
        AllocatedLimit DECIMAL(18,2) NOT NULL,
        CONSTRAINT UQ_User_Month_Category UNIQUE (UserId, MonthYear, CategoryId)
    );
END;

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'SavingsAccounts')
BEGIN
    CREATE TABLE SavingsAccounts (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL FOREIGN KEY REFERENCES Users(Id) ON DELETE CASCADE,
        AccountType NVARCHAR(50) NOT NULL,
        TargetAmount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
        CurrentAmount DECIMAL(18,2) NOT NULL DEFAULT 0.00
    );
END;

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'BankAccounts')
BEGIN
    CREATE TABLE BankAccounts (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL FOREIGN KEY REFERENCES Users(Id) ON DELETE CASCADE,
        BankName NVARCHAR(100) NOT NULL,
        AccountType NVARCHAR(50) NOT NULL,
        CurrentBalance DECIMAL(18,2) NOT NULL DEFAULT 0.00,
        IsPrimarySalary BIT NOT NULL DEFAULT 0,
        AccountNumberMasked NVARCHAR(30) NULL,
        LastUpdated DATE NULL
    );
END;

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'EmailNotificationConfigs')
BEGIN
    CREATE TABLE EmailNotificationConfigs (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL UNIQUE FOREIGN KEY REFERENCES Users(Id) ON DELETE CASCADE,
        Enabled BIT NOT NULL DEFAULT 1,
        RecipientEmail NVARCHAR(150) NOT NULL,
        DailyDigestEnabled BIT NOT NULL DEFAULT 1,
        DailyDigestTime NVARCHAR(10) NOT NULL DEFAULT '21:00',
        BudgetBreachAlert BIT NOT NULL DEFAULT 1,
        EmiReminders BIT NOT NULL DEFAULT 1,
        EmiDaysBefore INT NOT NULL DEFAULT 2,
        LentDueReminders BIT NOT NULL DEFAULT 1,
        PaymentAcknowledgements BIT NOT NULL DEFAULT 1,
        SmtpHost NVARCHAR(150) NULL,
        SmtpPort INT NULL DEFAULT 587,
        SmtpUser NVARCHAR(150) NULL,
        SmtpPassword NVARCHAR(255) NULL,
        SenderName NVARCHAR(100) NULL DEFAULT 'FinTracker Alerts',
        UpdatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
END;

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'UserDocuments')
BEGIN
    CREATE TABLE UserDocuments (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL FOREIGN KEY REFERENCES Users(Id) ON DELETE CASCADE,
        Title NVARCHAR(200) NOT NULL,
        OriginalFileName NVARCHAR(255) NOT NULL,
        FileType NVARCHAR(100) NOT NULL,
        FileSize INT NOT NULL,
        FileData NVARCHAR(MAX) NOT NULL,
        FolderName NVARCHAR(100) NOT NULL DEFAULT 'General',
        Category NVARCHAR(100) NOT NULL DEFAULT 'Other',
        Notes NVARCHAR(MAX) NULL,
        Tags NVARCHAR(255) NULL,
        CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIME2 NULL
    );
END;

-- ============================================================================
-- PERFORMANCE INDEXES
-- ============================================================================

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_UserDocuments_UserId' AND object_id = OBJECT_ID('UserDocuments'))
BEGIN
    CREATE INDEX IX_UserDocuments_UserId ON UserDocuments(UserId, FolderName, CreatedAt DESC);
END;

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_Expenses_UserId_ExpenseDate' AND object_id = OBJECT_ID('Expenses'))
BEGIN
    CREATE INDEX IX_Expenses_UserId_ExpenseDate ON Expenses(UserId, ExpenseDate DESC);
END;

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_Expenses_CategoryId' AND object_id = OBJECT_ID('Expenses'))
BEGIN
    CREATE INDEX IX_Expenses_CategoryId ON Expenses(CategoryId);
END;

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_Expenses_PaymentMethodId' AND object_id = OBJECT_ID('Expenses'))
BEGIN
    CREATE INDEX IX_Expenses_PaymentMethodId ON Expenses(PaymentMethodId);
END;

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_Loans_UserId' AND object_id = OBJECT_ID('Loans'))
BEGIN
    CREATE INDEX IX_Loans_UserId ON Loans(UserId, IsActive);
END;

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_LoanRepayments_LoanId' AND object_id = OBJECT_ID('LoanRepayments'))
BEGIN
    CREATE INDEX IX_LoanRepayments_LoanId ON LoanRepayments(LoanId, PaymentDate DESC);
END;

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_MonthlyBudgets_UserId_MonthYear' AND object_id = OBJECT_ID('MonthlyBudgets'))
BEGIN
    CREATE INDEX IX_MonthlyBudgets_UserId_MonthYear ON MonthlyBudgets(UserId, MonthYear);
END;
