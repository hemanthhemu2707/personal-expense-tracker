const sql = require('mssql');
(async () => {
  const pool = await sql.connect('Server=db66657.public.databaseasp.net;Database=db66657;User Id=db66657;Password=Yj5@c-N97Ea=;Encrypt=True;TrustServerCertificate=True;MultipleActiveResultSets=True;');
  const userId = 1;
  const userRes = await pool.request()
    .input('UserId', sql.Int, userId)
    .query(`
      SELECT TOP 1 
        UserId AS id, Email, DisplayName,
        CAST(MonthlyIncome AS FLOAT) AS MonthlyIncome,
        UpdatedAt AS CreatedAt,
        ISNULL(SalaryDay, 2) AS SalaryDay,
        ISNULL(DailyBudgetMode, 'dynamic') AS DailyBudgetMode,
        CAST(ISNULL(CustomDailyTarget, 700) AS FLOAT) AS CustomDailyTarget,
        CAST(ISNULL(TargetSavings, 20000) AS FLOAT) AS TargetSavings
      FROM UserSettings 
      WHERE UserId = @UserId
    `);
  console.log('User settings result:', userRes.recordset);

  const catRes = await pool.request().query('SELECT Id AS id, Name AS name, Icon AS icon, Type AS type, IsActive AS isActive FROM ExpenseCategories WHERE IsActive = 1');
  console.log('Categories count:', catRes.recordset.length);

  const pmRes = await pool.request().query('SELECT Id AS id, Name AS name FROM PaymentMethods');
  console.log('Payment methods:', pmRes.recordset);

  const bankRes = await pool.request()
    .input('UserId', sql.Int, userId)
    .query(`
      SELECT 
        Id AS id,
        UserId AS userId,
        BankName AS bankName,
        AccountType AS accountType,
        CAST(CurrentBalance AS FLOAT) AS currentBalance,
        IsPrimarySalary AS isPrimarySalary,
        AccountNumberMasked AS accountNumberMasked,
        CONVERT(VARCHAR(10), LastUpdated, 120) AS lastUpdated
      FROM BankAccounts
      WHERE UserId = @UserId
      ORDER BY IsPrimarySalary DESC, Id ASC
    `);
  console.log('Bank accounts from DB:', bankRes.recordset);

  const expRes = await pool.request()
    .input('UserId', sql.Int, userId)
    .query(`
      SELECT 
        e.Id AS id,
        e.UserId AS userId,
        CAST(e.Amount AS FLOAT) AS amount,
        e.CategoryId AS categoryId,
        e.PaymentMethodId AS paymentMethodId,
        e.BankAccountId AS bankAccountId,
        CONVERT(VARCHAR(10), e.ExpenseDate, 120) AS expenseDate,
        e.Description AS description,
        e.CreatedAt AS createdAt,
        e.IsActive AS isActive,
        c.Name AS categoryName,
        c.Icon AS categoryIcon,
        p.Name AS paymentMethodName,
        b.BankName AS bankName
      FROM Expenses e
      JOIN ExpenseCategories c ON e.CategoryId = c.Id
      JOIN PaymentMethods p ON e.PaymentMethodId = p.Id
      LEFT JOIN BankAccounts b ON e.BankAccountId = b.Id
      WHERE e.UserId = @UserId AND e.IsActive = 1
      ORDER BY e.ExpenseDate DESC, e.CreatedAt DESC
    `);
  console.log('Expenses from DB count:', expRes.recordset.length);

  await pool.close();
})().catch(console.error);
