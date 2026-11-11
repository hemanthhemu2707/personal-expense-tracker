const sql = require('mssql');
(async () => {
  const pool = await sql.connect('Server=db66657.public.databaseasp.net;Database=db66657;User Id=db66657;Password=Yj5@c-N97Ea=;Encrypt=True;TrustServerCertificate=True;MultipleActiveResultSets=True;');
  const expCheck = await pool.request().query("SELECT * FROM sys.tables WHERE name = 'Expenses'");
  console.log('Expenses table exists in sys.tables:', expCheck.recordset.length > 0);
  
  if (expCheck.recordset.length === 0) {
    console.log('Creating Expenses table...');
    await pool.request().query(`
      CREATE TABLE Expenses (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL DEFAULT 1,
        Amount DECIMAL(18,2) NOT NULL,
        CategoryId INT NOT NULL,
        PaymentMethodId INT NOT NULL,
        BankAccountId INT NULL,
        ExpenseDate DATE NOT NULL,
        Description NVARCHAR(255) NULL,
        CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        IsActive BIT NOT NULL DEFAULT 1
      );
    `);
    console.log('Expenses table created successfully!');
  } else {
    const cols = await pool.request().query("SELECT COLUMN_NAME, DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'Expenses'");
    console.log('Existing columns in Expenses:', cols.recordset);
  }

  // Check UserSettings table
  const usCheck = await pool.request().query("SELECT * FROM sys.tables WHERE name = 'UserSettings'");
  console.log('UserSettings table exists:', usCheck.recordset.length > 0);
  if (usCheck.recordset.length === 0) {
    console.log('Creating UserSettings table...');
    await pool.request().query(`
      CREATE TABLE UserSettings (
        UserId INT PRIMARY KEY DEFAULT 1,
        Email NVARCHAR(150) NOT NULL DEFAULT 'hemanthhemu2707@gmail.com',
        DisplayName NVARCHAR(100) NOT NULL DEFAULT 'Hemanth G',
        MonthlyIncome DECIMAL(18,2) NOT NULL DEFAULT 98000.00,
        SalaryDay INT NOT NULL DEFAULT 2,
        DailyBudgetMode NVARCHAR(50) NOT NULL DEFAULT 'dynamic',
        CustomDailyTarget DECIMAL(18,2) NOT NULL DEFAULT 700.00,
        TargetSavings DECIMAL(18,2) NOT NULL DEFAULT 20000.00,
        UpdatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
      );
      INSERT INTO UserSettings (UserId, Email, DisplayName, MonthlyIncome, SalaryDay, DailyBudgetMode, CustomDailyTarget, TargetSavings)
      VALUES (1, 'hemanthhemu2707@gmail.com', 'Hemanth G', 98000.00, 2, 'dynamic', 700.00, 20000.00);
    `);
    console.log('UserSettings table created and seeded!');
  } else {
    const s = await pool.request().query("SELECT * FROM UserSettings");
    console.log('UserSettings row:', s.recordset);
  }

  // Check if Cash in Hand is in BankAccounts
  const cashCheck = await pool.request().query("SELECT * FROM BankAccounts WHERE AccountType = 'Cash Wallet' OR BankName LIKE '%Cash%'");
  console.log('Cash account exists:', cashCheck.recordset);
  if (cashCheck.recordset.length === 0) {
    console.log('Adding Cash in Hand account...');
    await pool.request().query(`
      INSERT INTO BankAccounts (UserId, BankName, AccountType, CurrentBalance, IsPrimarySalary, AccountNumberMasked, LastUpdated)
      VALUES (1, 'Cash in Hand', 'Cash Wallet', 1500.00, 0, 'CASH-WALLET', CAST(GETDATE() AS DATE));
    `);
    console.log('Cash account inserted!');
  }

  await pool.close();
})().catch(console.error);
