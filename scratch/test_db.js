const sql = require('mssql');
(async () => {
  const pool = await sql.connect('Server=db66657.public.databaseasp.net;Database=db66657;User Id=db66657;Password=Yj5@c-N97Ea=;Encrypt=True;TrustServerCertificate=True;MultipleActiveResultSets=True;');
  try {
    await pool.request().input('UserId', sql.Int, 1).query('SELECT Id FROM Users WHERE Id = @UserId');
    console.log('Query succeeded');
  } catch (err) {
    console.log('Query failed with error:', err.message);
  }
  const cols = await pool.request().query("SELECT COLUMN_NAME, DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'Users'");
  console.log('Users columns:', cols.recordset);
  await pool.close();
})().catch(console.error);
