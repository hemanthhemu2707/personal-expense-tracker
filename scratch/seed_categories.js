const sql = require('mssql');
(async () => {
  const pool = await sql.connect('Server=db66657.public.databaseasp.net;Database=db66657;User Id=db66657;Password=Yj5@c-N97Ea=;Encrypt=True;TrustServerCertificate=True;MultipleActiveResultSets=True;');
  const cats = [
    { id: 1, name: 'Food', icon: '🍔', type: 'Expense' },
    { id: 2, name: 'Tea/Coffee', icon: '☕', type: 'Expense' },
    { id: 3, name: 'Petrol', icon: '⛽', type: 'Expense' },
    { id: 4, name: 'Travel', icon: '🚗', type: 'Expense' },
    { id: 5, name: 'Home Expenses', icon: '🏠', type: 'Expense' },
    { id: 6, name: 'Family Maintenance', icon: '👨‍👩‍👧', type: 'Expense' },
    { id: 7, name: 'Shopping', icon: '🛍️', type: 'Expense' },
    { id: 8, name: 'Medical', icon: '🏥', type: 'Expense' },
    { id: 9, name: 'Mobile/Internet', icon: '📱', type: 'Expense' },
    { id: 10, name: 'Entertainment', icon: '🎬', type: 'Expense' },
    { id: 11, name: 'Personal', icon: '👤', type: 'Expense' },
    { id: 12, name: 'Loan EMI', icon: '💳', type: 'Debt' },
    { id: 13, name: 'Credit Card Repayment', icon: '💳', type: 'Transfer' },
    { id: 14, name: 'Gold Loan Interest', icon: '💰', type: 'Debt' },
    { id: 15, name: 'Personal Debt Repayment', icon: '🤝', type: 'Debt' },
    { id: 16, name: 'Other', icon: '📦', type: 'Expense' }
  ];

  for (const c of cats) {
    await pool.request()
      .input('Name', sql.NVarChar, c.name)
      .input('Icon', sql.NVarChar, c.icon)
      .input('Type', sql.NVarChar, c.type)
      .query(`
        IF NOT EXISTS (SELECT * FROM ExpenseCategories WHERE Name = @Name)
        BEGIN
          INSERT INTO ExpenseCategories (Name, Icon, Type, IsActive)
          VALUES (@Name, @Icon, @Type, 1)
        END
      `);
  }
  console.log('Categories seeded into ExpenseCategories!');
  const check = await pool.request().query('SELECT * FROM ExpenseCategories');
  console.log('Seeded categories count:', check.recordset.length);
  await pool.close();
})().catch(console.error);
