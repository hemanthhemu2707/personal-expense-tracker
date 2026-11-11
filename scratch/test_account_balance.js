const sql = require('mssql');
(async () => {
  const pool = await sql.connect('Server=db66657.public.databaseasp.net;Database=db66657;User Id=db66657;Password=Yj5@c-N97Ea=;Encrypt=True;TrustServerCertificate=True;MultipleActiveResultSets=True;');
  const hdfc = await pool.request().query('SELECT Id, BankName, CurrentBalance FROM BankAccounts WHERE Id = 2');
  console.log('HDFC before test:', hdfc.recordset[0]);
  await pool.close();
})().catch(console.error);
