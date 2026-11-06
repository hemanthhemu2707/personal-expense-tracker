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
  return res.json(fallbackStore.categories);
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
          .input('Name', sql.NVarChar(50), name)
          .input('Icon', sql.NVarChar(50), icon)
          .input('Type', sql.NVarChar(20), type)
          .query(`
            INSERT INTO ExpenseCategories (Name, Icon, Type, IsActive)
            OUTPUT INSERTED.Id AS id, INSERTED.Name AS name, INSERTED.Icon AS icon, INSERTED.Type AS type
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
    name,
    icon,
    type: type as any,
    isActive: true
  };
  fallbackStore.categories.push(newCat);
  return res.status(201).json(newCat);
}
