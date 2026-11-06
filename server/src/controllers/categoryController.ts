import { Request, Response } from 'express';
import { getPool, isDbActive, fallbackStore, sql } from '../config/db';

export async function getCategories(req: Request, res: Response) {
  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        const result = await pool.request().query('SELECT Id AS id, Name AS name, Icon AS icon, Type AS type, IsActive AS isActive FROM ExpenseCategories WHERE IsActive = 1 ORDER BY Id ASC');
        return res.json(result.recordset);
      }
    } catch (e) {}
  }
  return res.json(fallbackStore.categories.filter(c => c.isActive !== false));
}

export async function getPaymentMethods(req: Request, res: Response) {
  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        const result = await pool.request().query('SELECT Id AS id, Name AS name FROM PaymentMethods ORDER BY Id ASC');
        return res.json(result.recordset);
      }
    } catch (e) {}
  }
  return res.json(fallbackStore.paymentMethods);
}

export async function createCategory(req: Request, res: Response) {
  const { name, icon, type = 'Expense' } = req.body;
  if (!name || !icon) {
    return res.status(400).json({ error: 'Name and icon are required' });
  }

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        const result = await pool.request()
          .input('Name', sql.NVarChar(50), name.trim())
          .input('Icon', sql.NVarChar(50), icon.trim())
          .input('Type', sql.NVarChar(20), type)
          .query(`
            INSERT INTO ExpenseCategories (Name, Icon, Type, IsActive)
            OUTPUT INSERTED.Id AS id, INSERTED.Name AS name, INSERTED.Icon AS icon, INSERTED.Type AS type, INSERTED.IsActive AS isActive
            VALUES (@Name, @Icon, @Type, 1)
          `);
        return res.status(201).json(result.recordset[0]);
      }
    } catch (e: any) {
      console.error('createCategory error:', e.message);
    }
  }

  const newCat = {
    id: fallbackStore.categories.length + 1,
    name: name.trim(),
    icon: icon.trim(),
    type: type as any,
    isActive: true
  };
  fallbackStore.categories.push(newCat);
  return res.status(201).json(newCat);
}

export async function updateCategory(req: Request, res: Response) {
  const id = parseInt(req.params.id, 10);
  const { name, icon, type } = req.body;

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        await pool.request()
          .input('Id', sql.Int, id)
          .input('Name', sql.NVarChar(50), name ? name.trim() : null)
          .input('Icon', sql.NVarChar(50), icon ? icon.trim() : null)
          .input('Type', sql.NVarChar(20), type || null)
          .query(`
            UPDATE ExpenseCategories 
            SET Name = ISNULL(@Name, Name),
                Icon = ISNULL(@Icon, Icon),
                Type = ISNULL(@Type, Type)
            WHERE Id = @Id
          `);
        return res.json({ success: true, id });
      }
    } catch (e: any) {
      console.error('updateCategory error:', e.message);
    }
  }

  const cat = fallbackStore.categories.find(c => c.id === id);
  if (cat) {
    if (name) cat.name = name.trim();
    if (icon) cat.icon = icon.trim();
    if (type) cat.type = type as any;
  }
  return res.json({ success: true, id });
}

export async function deleteCategory(req: Request, res: Response) {
  const id = parseInt(req.params.id, 10);

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        await pool.request()
          .input('Id', sql.Int, id)
          .query('UPDATE ExpenseCategories SET IsActive = 0 WHERE Id = @Id');
        return res.json({ success: true, message: 'Category removed' });
      }
    } catch (e: any) {
      console.error('deleteCategory error:', e.message);
    }
  }

  const cat = fallbackStore.categories.find(c => c.id === id);
  if (cat) {
    cat.isActive = false;
  }
  return res.json({ success: true, message: 'Category removed' });
}
