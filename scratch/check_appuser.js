const sql = require('mssql');
(async () => {
  const pool = await sql.connect('Server=db66657.public.databaseasp.net;Database=db66657;User Id=db66657;Password=Yj5@c-N97Ea=;Encrypt=True;TrustServerCertificate=True;MultipleActiveResultSets=True;');
  const cols = await pool.request().query("SELECT COLUMN_NAME, DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'AppUser'");
  console.log('AppUser columns:', cols.recordset);
  await pool.close();
})().catch(console.error);
