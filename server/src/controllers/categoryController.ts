import { Request, Response } from 'express';
import { getPool, isDbActive, fallbackStore, sql } from '../config/db';
import { invalidateReferenceCache } from './dashboardController';

export async function getCategories(req: Request, res: Response) {
  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        const result = await pool.request().query('SELECT Id AS id, Name AS name, Icon AS icon, Type AS type, COALESCE(IsDebtRepayment, FALSE) AS isDebtRepayment, IsActive AS isActive FROM ExpenseCategories WHERE IsActive = 1 ORDER BY Id ASC');
        return res.json(result.recordset);
      }
    } catch (e: any) {
      console.error('getCategories error:', e.message);
    }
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
    } catch (e: any) {
      console.error('getPaymentMethods error:', e.message);
    }
  }
  return res.json(fallbackStore.paymentMethods);
}

export async function createCategory(req: Request, res: Response) {
  const { name, icon, type = 'Expense', isDebtRepayment } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Category name is required' });
  }

  const cleanName = name.trim();
  const cleanIcon = (icon && icon.trim()) ? icon.trim() : '📦';
  const cleanIsDebt = isDebtRepayment !== undefined ? Boolean(isDebtRepayment) : type === 'Debt';
  const cleanType = cleanIsDebt ? (type === 'Transfer' ? 'Transfer' : 'Debt') : (type === 'Debt' ? 'Expense' : (type || 'Expense'));

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        // Check if category with this name already exists
        const checkRes = await pool.request()
          .input('Name', sql.NVarChar(50), cleanName)
          .query('SELECT Id AS id, Name AS name, Icon AS icon, Type AS type, COALESCE(IsDebtRepayment, FALSE) AS isDebtRepayment, IsActive AS isActive FROM ExpenseCategories WHERE LOWER(Name) = LOWER(@Name)');

        if (checkRes.recordset && checkRes.recordset.length > 0) {
          const existing = checkRes.recordset[0];
          if (existing.isActive) {
            return res.status(400).json({ error: `Category "${cleanName}" already exists.` });
          } else {
            // Reactivate inactive category
            await pool.request()
              .input('Id', sql.Int, existing.id)
              .input('Icon', sql.NVarChar(50), cleanIcon)
              .input('Type', sql.NVarChar(20), cleanType)
              .input('IsDebtRepayment', sql.Bit, cleanIsDebt)
              .input('Name', sql.NVarChar(50), cleanName)
              .query(`
                UPDATE ExpenseCategories 
                SET IsActive = 1, Icon = @Icon, Type = @Type, IsDebtRepayment = @IsDebtRepayment, Name = @Name 
                WHERE Id = @Id
              `);
            invalidateReferenceCache();
            return res.status(201).json({ id: existing.id, name: cleanName, icon: cleanIcon, type: cleanType, isDebtRepayment: cleanIsDebt, isActive: 1 });
          }
        }

        const result = await pool.request()
          .input('Name', sql.NVarChar(50), cleanName)
          .input('Icon', sql.NVarChar(50), cleanIcon)
          .input('Type', sql.NVarChar(20), cleanType)
          .input('IsDebtRepayment', sql.Bit, cleanIsDebt)
          .query(`
            INSERT INTO ExpenseCategories (Name, Icon, Type, IsDebtRepayment, IsActive)
            OUTPUT INSERTED.Id AS id, INSERTED.Name AS name, INSERTED.Icon AS icon, INSERTED.Type AS type, INSERTED.IsDebtRepayment AS isDebtRepayment, INSERTED.IsActive AS isActive
            VALUES (@Name, @Icon, @Type, @IsDebtRepayment, 1)
          `);
        invalidateReferenceCache();
        return res.status(201).json(result.recordset[0]);
      }
    } catch (e: any) {
      console.error('createCategory error:', e.message);
      return res.status(500).json({ error: e.message || 'Database error creating category' });
    }
  }

  const existingFallback = fallbackStore.categories.find(c => c.name.toLowerCase() === cleanName.toLowerCase());
  if (existingFallback) {
    if (existingFallback.isActive) {
      return res.status(400).json({ error: `Category "${cleanName}" already exists.` });
    }
    existingFallback.isActive = true;
    existingFallback.icon = cleanIcon;
    existingFallback.type = cleanType as any;
    existingFallback.isDebtRepayment = cleanIsDebt;
    invalidateReferenceCache();
    return res.status(201).json(existingFallback);
  }

  const newCat = {
    id: fallbackStore.categories.length + 1,
    name: cleanName,
    icon: cleanIcon,
    type: cleanType as any,
    isDebtRepayment: cleanIsDebt,
    isActive: true
  };
  fallbackStore.categories.push(newCat);
  invalidateReferenceCache();
  return res.status(201).json(newCat);
}

export async function updateCategory(req: Request, res: Response) {
  const id = parseInt(req.params.id, 10);
  const { name, icon, type, isDebtRepayment } = req.body;

  if (isNaN(id) || id <= 0) {
    return res.status(400).json({ error: 'Valid category ID is required' });
  }

  const cleanName = name ? name.trim() : null;
  const cleanIcon = icon ? icon.trim() : null;
  const hasIsDebt = isDebtRepayment !== undefined && isDebtRepayment !== null;
  const cleanIsDebt = hasIsDebt ? Boolean(isDebtRepayment) : null;
  const cleanType = hasIsDebt
    ? (cleanIsDebt ? (type === 'Transfer' ? 'Transfer' : 'Debt') : (type === 'Debt' ? 'Expense' : (type || null)))
    : (type || null);

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        // If renaming, check for conflict with other active categories
        if (cleanName) {
          const conflictRes = await pool.request()
            .input('Id', sql.Int, id)
            .input('Name', sql.NVarChar(50), cleanName)
            .query('SELECT Id AS id FROM ExpenseCategories WHERE LOWER(Name) = LOWER(@Name) AND Id != @Id AND IsActive = 1');
          if (conflictRes.recordset && conflictRes.recordset.length > 0) {
            return res.status(400).json({ error: `Another category with name "${cleanName}" already exists.` });
          }

          // If there is an inactive category with that name, remove it to avoid conflict
          await pool.request()
            .input('Id', sql.Int, id)
            .input('Name', sql.NVarChar(50), cleanName)
            .query('DELETE FROM ExpenseCategories WHERE LOWER(Name) = LOWER(@Name) AND Id != @Id AND IsActive = 0');
        }

        await pool.request()
          .input('Id', sql.Int, id)
          .input('Name', sql.NVarChar(50), cleanName)
          .input('Icon', sql.NVarChar(50), cleanIcon)
          .input('Type', sql.NVarChar(20), cleanType)
          .input('IsDebtRepayment', sql.Bit, cleanIsDebt)
          .query(`
            UPDATE ExpenseCategories 
            SET Name = ISNULL(@Name, Name),
                Icon = ISNULL(@Icon, Icon),
                Type = ISNULL(@Type, Type),
                IsDebtRepayment = ISNULL(@IsDebtRepayment, IsDebtRepayment)
            WHERE Id = @Id
          `);
        invalidateReferenceCache();

        const getRes = await pool.request()
          .input('Id', sql.Int, id)
          .query('SELECT Id AS id, Name AS name, Icon AS icon, Type AS type, COALESCE(IsDebtRepayment, FALSE) AS isDebtRepayment, IsActive AS isActive FROM ExpenseCategories WHERE Id = @Id');

        const updatedCategory = getRes.recordset?.[0] || { id, name: cleanName, icon: cleanIcon, type: cleanType, isDebtRepayment: cleanIsDebt ?? false, isActive: true };
        return res.json({ success: true, id, category: updatedCategory });
      }
    } catch (e: any) {
      console.error('updateCategory error:', e.message);
      return res.status(500).json({ error: e.message || 'Database error updating category' });
    }
  }

  const cat = fallbackStore.categories.find(c => c.id === id);
  if (cat) {
    if (cleanName) cat.name = cleanName;
    if (cleanIcon) cat.icon = cleanIcon;
    if (cleanType) cat.type = cleanType as any;
    if (hasIsDebt) cat.isDebtRepayment = Boolean(cleanIsDebt);
  }
  invalidateReferenceCache();
  return res.json({ success: true, id, category: cat });
}

export async function deleteCategory(req: Request, res: Response) {
  const id = parseInt(req.params.id, 10);

  if (isNaN(id) || id <= 0) {
    return res.status(400).json({ error: 'Valid category ID is required' });
  }

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        // Check if any expenses are using this category
        const expCheck = await pool.request()
          .input('Id', sql.Int, id)
          .query('SELECT COUNT(*) AS cnt FROM Expenses WHERE CategoryId = @Id');
        const count = expCheck.recordset?.[0]?.cnt || 0;

        if (Number(count) === 0) {
          await pool.request()
            .input('Id', sql.Int, id)
            .query('DELETE FROM ExpenseCategories WHERE Id = @Id');
        } else {
          await pool.request()
            .input('Id', sql.Int, id)
            .query('UPDATE ExpenseCategories SET IsActive = 0 WHERE Id = @Id');
        }
        invalidateReferenceCache();
        return res.json({ success: true, message: 'Category removed', id });
      }
    } catch (e: any) {
      console.error('deleteCategory error:', e.message);
      return res.status(500).json({ error: e.message || 'Database error deleting category' });
    }
  }

  const cat = fallbackStore.categories.find(c => c.id === id);
  if (cat) {
    cat.isActive = false;
  }
  invalidateReferenceCache();
  return res.json({ success: true, message: 'Category removed', id });
}

// ---------------- LOAN CATEGORIES ---------------- //

export async function getLoanCategories(req: Request, res: Response) {
  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        const result = await pool.request().query('SELECT Id AS id, Name AS name, Icon AS icon, Direction AS direction, IsActive AS isActive FROM LoanCategories WHERE IsActive = 1 ORDER BY Id ASC');
        return res.json(result.recordset);
      }
    } catch (e: any) {
      console.error('getLoanCategories DB error:', e.message);
    }
  }

  const defaultLoanCats = [
    { id: 1, name: 'Bank Loan', icon: '🏦', direction: 'BORROWED', isActive: true },
    { id: 2, name: 'Credit Card', icon: '💳', direction: 'BORROWED', isActive: true },
    { id: 3, name: 'Gold Loan', icon: '💰', direction: 'BORROWED', isActive: true },
    { id: 4, name: 'Friend/Family', icon: '🤝', direction: 'BOTH', isActive: true },
    { id: 5, name: 'Personal Loan', icon: '💼', direction: 'BORROWED', isActive: true },
    { id: 6, name: 'Vehicle Loan', icon: '🚗', direction: 'BORROWED', isActive: true },
    { id: 7, name: 'Home Loan', icon: '🏠', direction: 'BORROWED', isActive: true },
    { id: 8, name: 'Education Loan', icon: '🎓', direction: 'BORROWED', isActive: true },
    { id: 9, name: 'Personal Lending (Given)', icon: '💸', direction: 'LENT', isActive: true }
  ];
  return res.json(defaultLoanCats);
}

export async function createLoanCategory(req: Request, res: Response) {
  const { name, icon = '🏦', direction = 'BORROWED' } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Loan category name is required' });
  }

  const cleanName = name.trim();
  const cleanIcon = icon ? icon.trim() : '🏦';
  const cleanDir = direction || 'BORROWED';

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        const result = await pool.request()
          .input('Name', sql.NVarChar(100), cleanName)
          .input('Icon', sql.NVarChar(50), cleanIcon)
          .input('Direction', sql.NVarChar(20), cleanDir)
          .query(`
            INSERT INTO LoanCategories (UserId, Name, Icon, Direction, IsActive)
            OUTPUT INSERTED.Id AS id, INSERTED.Name AS name, INSERTED.Icon AS icon, INSERTED.Direction AS direction, INSERTED.IsActive AS isActive
            VALUES (1, @Name, @Icon, @Direction, 1)
          `);
        invalidateReferenceCache();
        return res.status(201).json(result.recordset[0]);
      }
    } catch (e: any) {
      console.error('createLoanCategory error:', e.message);
      return res.status(500).json({ error: e.message || 'Database error creating loan category' });
    }
  }

  const newCat = {
    id: Date.now(),
    name: cleanName,
    icon: cleanIcon,
    direction: cleanDir,
    isActive: true
  };
  invalidateReferenceCache();
  return res.status(201).json(newCat);
}

export async function updateLoanCategory(req: Request, res: Response) {
  const id = parseInt(req.params.id, 10);
  const { name, icon, direction } = req.body;

  if (isNaN(id) || id <= 0) {
    return res.status(400).json({ error: 'Valid loan category ID is required' });
  }

  const cleanName = name ? name.trim() : null;
  const cleanIcon = icon ? icon.trim() : null;
  const cleanDir = direction || null;

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        await pool.request()
          .input('Id', sql.Int, id)
          .input('Name', sql.NVarChar(100), cleanName)
          .input('Icon', sql.NVarChar(50), cleanIcon)
          .input('Direction', sql.NVarChar(20), cleanDir)
          .query(`
            UPDATE LoanCategories 
            SET Name = ISNULL(@Name, Name),
                Icon = ISNULL(@Icon, Icon),
                Direction = ISNULL(@Direction, Direction)
            WHERE Id = @Id
          `);
        invalidateReferenceCache();

        const getRes = await pool.request()
          .input('Id', sql.Int, id)
          .query('SELECT Id AS id, Name AS name, Icon AS icon, Direction AS direction, IsActive AS isActive FROM LoanCategories WHERE Id = @Id');

        const updated = getRes.recordset?.[0] || { id, name: cleanName, icon: cleanIcon, direction: cleanDir, isActive: true };
        return res.json({ success: true, id, category: updated });
      }
    } catch (e: any) {
      console.error('updateLoanCategory error:', e.message);
      return res.status(500).json({ error: e.message || 'Database error updating loan category' });
    }
  }

  invalidateReferenceCache();
  return res.json({ success: true, id, category: { id, name: cleanName, icon: cleanIcon, direction: cleanDir, isActive: true } });
}

export async function deleteLoanCategory(req: Request, res: Response) {
  const id = parseInt(req.params.id, 10);

  if (isNaN(id) || id <= 0) {
    return res.status(400).json({ error: 'Valid loan category ID is required' });
  }

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        await pool.request()
          .input('Id', sql.Int, id)
          .query('UPDATE LoanCategories SET IsActive = 0 WHERE Id = @Id');
        invalidateReferenceCache();
        return res.json({ success: true, message: 'Loan category removed', id });
      }
    } catch (e: any) {
      console.error('deleteLoanCategory error:', e.message);
      return res.status(500).json({ error: e.message || 'Database error deleting loan category' });
    }
  }

  invalidateReferenceCache();
  return res.json({ success: true, message: 'Loan category removed', id });
}
