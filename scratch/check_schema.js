const sql = require('mssql');
(async () => {
  const pool = await sql.connect('Server=db66657.public.databaseasp.net;Database=db66657;User Id=db66657;Password=Yj5@c-N97Ea=;Encrypt=True;TrustServerCertificate=True;MultipleActiveResultSets=True;');
  const tables = await pool.request().query("SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_TYPE = 'BASE TABLE'");
  console.log('Tables:', tables.recordset.map(t => t.TABLE_NAME));
  
  for (const t of ['Expenses', 'ExpenseCategories', 'PaymentMethods', 'Loans', 'LoanRepayments', 'BankAccounts', 'BankTransactions']) {
    try {
      const cols = await pool.request().query(`SELECT COLUMN_NAME, DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = '${t}'`);
      console.log(`Columns of ${t}:`, cols.recordset.map(c => `${c.COLUMN_NAME} (${c.DATA_TYPE})`).join(', '));
    } catch (e) {
      console.log(`Error checking ${t}:`, e.message);
    }
  }
  await pool.close();
})().catch(console.error);
