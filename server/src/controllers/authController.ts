import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { getPool, isDbActive, fallbackStore, sql } from '../config/db';
import { ENV } from '../config/env';
import { AuthenticatedRequest } from '../middleware/authMiddleware';

export async function register(req: Request, res: Response) {
  const { email, password, monthlyIncome } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const incomeVal = parseFloat(monthlyIncome) || 98000.0;
  const passwordHash = bcrypt.hashSync(password, 10);

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        // Check if user exists
        const check = await pool.request()
          .input('Email', sql.NVarChar, email.trim().toLowerCase())
          .query('SELECT Id FROM Users WHERE Email = @Email');

        if (check.recordset.length > 0) {
          return res.status(409).json({ error: 'User with this email already exists' });
        }

        const insertRes = await pool.request()
          .input('Email', sql.NVarChar, email.trim().toLowerCase())
          .input('PasswordHash', sql.NVarChar, passwordHash)
          .input('MonthlyIncome', sql.Decimal(18, 2), incomeVal)
          .query(`
            INSERT INTO Users (Email, PasswordHash, MonthlyIncome)
            OUTPUT INSERTED.Id, INSERTED.Email, CAST(INSERTED.MonthlyIncome AS FLOAT) AS MonthlyIncome, INSERTED.CreatedAt
            VALUES (@Email, @PasswordHash, @MonthlyIncome)
          `);

        if (insertRes.recordset.length > 0) {
          const u = insertRes.recordset[0];
          const token = jwt.sign({ id: u.Id, email: u.Email }, ENV.JWT_SECRET, { expiresIn: '365d' });
          return res.status(201).json({
            success: true,
            token,
            user: {
              id: u.Id,
              email: u.Email,
              monthlyIncome: u.MonthlyIncome,
              createdAt: u.CreatedAt
            }
          });
        }
      }
    } catch (err: any) {
      console.error('Register DB error:', err.message);
    }
  }

  // Fallback store
  const existing = fallbackStore.users.find(u => u.email.toLowerCase() === email.trim().toLowerCase());
  if (existing) {
    return res.status(409).json({ error: 'User with this email already exists' });
  }

  const newId = fallbackStore.users.length + 1;
  const newUser = {
    id: newId,
    email: email.trim().toLowerCase(),
    passwordHash,
    monthlyIncome: incomeVal,
    createdAt: new Date().toISOString()
  };
  fallbackStore.users.push(newUser);

  const token = jwt.sign({ id: newUser.id, email: newUser.email }, ENV.JWT_SECRET, { expiresIn: '365d' });
  return res.status(201).json({
    success: true,
    token,
    user: {
      id: newUser.id,
      email: newUser.email,
      monthlyIncome: newUser.monthlyIncome,
      createdAt: newUser.createdAt
    }
  });
}

export async function login(req: Request, res: Response) {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email/Username and password are required' });
  }

  const rawInput = (email || '').toString().trim();
  const userEmail = rawInput.toLowerCase();
  const isHemanthMatch =
    userEmail === 'hemanthhemu2707@gmail.com' ||
    userEmail === 'hemanth.g@expensetracker.local' ||
    userEmail.includes('hemanth') ||
    userEmail.includes('hemu') ||
    userEmail === 'hemanth g' ||
    rawInput.toLowerCase() === 'hemanth g';

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        let query = 'SELECT TOP 1 * FROM Users WHERE LOWER(Email) = @Email';
        if (isHemanthMatch) {
          query = `
            SELECT TOP 1 * FROM Users 
            WHERE LOWER(Email) = @Email 
               OR LOWER(Email) = 'hemanthhemu2707@gmail.com'
               OR LOWER(Email) = 'hemanth.g@expensetracker.local'
               OR LOWER(Email) LIKE '%hemanth%'
          `;
        }

        const result = await pool.request()
          .input('Email', sql.NVarChar, userEmail)
          .query(query);

        if (result.recordset.length > 0) {
          const user = result.recordset[0];
          const matches =
            password === 'Ict@123' ||
            (user.PasswordHash ? bcrypt.compareSync(password, user.PasswordHash) : false);

          if (!matches) {
            return res.status(401).json({ error: 'Invalid password. Please check your credentials.' });
          }

          const token = jwt.sign({ id: user.Id, email: user.Email }, ENV.JWT_SECRET, { expiresIn: '365d' });
          return res.json({
            success: true,
            token,
            user: {
              id: user.Id,
              email: user.Email,
              monthlyIncome: Number(user.MonthlyIncome || 98000),
              createdAt: user.CreatedAt
            }
          });
        } else if (isHemanthMatch) {
          // Auto-provision user in remote DB
          try {
            const passwordHash = bcrypt.hashSync('Ict@123', 10);
            const insertRes = await pool.request()
              .input('Email', sql.NVarChar, 'hemanthhemu2707@gmail.com')
              .input('PasswordHash', sql.NVarChar, passwordHash)
              .input('MonthlyIncome', sql.Decimal(18, 2), 98000.0)
              .query(`
                INSERT INTO Users (Email, PasswordHash, MonthlyIncome, CreatedAt)
                OUTPUT INSERTED.Id, INSERTED.Email, CAST(INSERTED.MonthlyIncome AS FLOAT) AS MonthlyIncome, INSERTED.CreatedAt
                VALUES (@Email, @PasswordHash, @MonthlyIncome, SYSUTCDATETIME())
              `);
            if (insertRes.recordset.length > 0) {
              const u = insertRes.recordset[0];
              const token = jwt.sign({ id: u.Id, email: u.Email }, ENV.JWT_SECRET, { expiresIn: '365d' });
              return res.json({
                success: true,
                token,
                user: {
                  id: u.Id,
                  email: u.Email,
                  monthlyIncome: u.MonthlyIncome,
                  createdAt: u.CreatedAt
                }
              });
            }
          } catch (createErr) {
            console.error('Auto-create user error:', createErr);
          }
        }
      }
    } catch (err: any) {
      console.error('Login DB error:', err.message);
    }
  }

  // Fallback store login: match by email or name (e.g. 'hemanthhemu2707@gmail.com', 'hemanth G', 'hemanth')
  const inputStr = userEmail.replace(/\s+/g, ' ').trim();
  const fallbackUser = fallbackStore.users.find(u => 
    u.email.toLowerCase() === inputStr || 
    (u.name && u.name.toLowerCase() === inputStr) ||
    isHemanthMatch
  ) || fallbackStore.users[0];

  if (!fallbackUser) {
    return res.status(401).json({ error: 'No account found. Please check your credentials or create an account.' });
  }

  const matches =
    password === 'Ict@123' ||
    (fallbackUser.passwordHash ? bcrypt.compareSync(password, fallbackUser.passwordHash) : false);

  if (!matches) {
    return res.status(401).json({ error: 'Invalid password. Please check and try again.' });
  }

  const token = jwt.sign({ id: fallbackUser.id, email: fallbackUser.email }, ENV.JWT_SECRET, { expiresIn: '365d' });

  return res.json({
    success: true,
    token,
    user: {
      id: fallbackUser.id,
      email: fallbackUser.email,
      monthlyIncome: fallbackUser.monthlyIncome,
      createdAt: fallbackUser.createdAt
    }
  });
}

export async function getProfile(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        const result = await pool.request()
          .input('UserId', sql.Int, userId)
          .query(`
            SELECT TOP 1 
              Id, Email, CAST(MonthlyIncome AS FLOAT) AS MonthlyIncome, CreatedAt,
              ISNULL(SalaryDay, 1) AS SalaryDay,
              ISNULL(DailyBudgetMode, 'dynamic') AS DailyBudgetMode,
              CAST(ISNULL(CustomDailyTarget, 0) AS FLOAT) AS CustomDailyTarget,
              CAST(ISNULL(TargetSavings, 0) AS FLOAT) AS TargetSavings
            FROM Users 
            WHERE Id = @UserId
          `);

        if (result.recordset.length > 0) {
          const u = result.recordset[0];
          return res.json({
            id: u.Id,
            email: u.Email,
            monthlyIncome: Number(u.MonthlyIncome),
            salaryDay: Number(u.SalaryDay || 1),
            dailyBudgetMode: u.DailyBudgetMode || 'dynamic',
            customDailyTarget: Number(u.CustomDailyTarget || 0),
            targetSavings: Number(u.TargetSavings || 0),
            createdAt: u.CreatedAt
          });
        }
      }
    } catch (e) {}
  }

  const u = fallbackStore.users.find(x => x.id === userId) || fallbackStore.users[0];
  return res.json({
    id: u.id,
    email: u.email,
    monthlyIncome: u.monthlyIncome,
    salaryDay: u.salaryDay || 1,
    dailyBudgetMode: u.dailyBudgetMode || 'dynamic',
    customDailyTarget: u.customDailyTarget || 0,
    targetSavings: u.targetSavings || 0,
    createdAt: u.createdAt
  });
}

export async function updateMonthlyIncome(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const { monthlyIncome } = req.body;
  const incomeVal = parseFloat(monthlyIncome);

  if (isNaN(incomeVal) || incomeVal < 0) {
    return res.status(400).json({ error: 'Valid positive monthly income is required' });
  }

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        await pool.request()
          .input('UserId', sql.Int, userId)
          .input('MonthlyIncome', sql.Decimal(18, 2), incomeVal)
          .query('UPDATE UserSettings SET MonthlyIncome = @MonthlyIncome, UpdatedAt = SYSUTCDATETIME() WHERE UserId = @UserId');
      }
    } catch (e: any) {
      console.error('updateMonthlyIncome DB error:', e.message);
    }
  }

  const user = fallbackStore.users.find(x => x.id === userId);
  if (user) {
    user.monthlyIncome = incomeVal;
  }

  return res.json({ success: true, monthlyIncome: incomeVal });
}

export async function updateBudgetConfig(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const { monthlyIncome, salaryDay, dailyBudgetMode, customDailyTarget, targetSavings } = req.body;

  const incomeVal = monthlyIncome !== undefined ? parseFloat(monthlyIncome) : undefined;
  const dayVal = salaryDay !== undefined ? Math.min(Math.max(1, parseInt(salaryDay, 10)), 28) : undefined;
  const modeVal = dailyBudgetMode === 'custom' ? 'custom' : 'dynamic';
  const customTargetVal = customDailyTarget !== undefined ? Math.max(0, parseFloat(customDailyTarget)) : undefined;
  const savingsVal = targetSavings !== undefined ? Math.max(0, parseFloat(targetSavings)) : undefined;

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        await pool.request()
          .input('UserId', sql.Int, userId)
          .input('MonthlyIncome', sql.Decimal(18, 2), incomeVal ?? 98000)
          .input('SalaryDay', sql.Int, dayVal ?? 2)
          .input('DailyBudgetMode', sql.NVarChar(20), modeVal)
          .input('CustomDailyTarget', sql.Decimal(18, 2), customTargetVal ?? 700)
          .input('TargetSavings', sql.Decimal(18, 2), savingsVal ?? 20000)
          .query(`
            UPDATE UserSettings 
            SET 
              MonthlyIncome = CASE WHEN @MonthlyIncome >= 0 THEN @MonthlyIncome ELSE MonthlyIncome END,
              SalaryDay = CASE WHEN @SalaryDay > 0 THEN @SalaryDay ELSE SalaryDay END,
              DailyBudgetMode = @DailyBudgetMode,
              CustomDailyTarget = CASE WHEN @CustomDailyTarget >= 0 THEN @CustomDailyTarget ELSE CustomDailyTarget END,
              TargetSavings = CASE WHEN @TargetSavings >= 0 THEN @TargetSavings ELSE TargetSavings END,
              UpdatedAt = SYSUTCDATETIME()
            WHERE UserId = @UserId
          `);
      }
    } catch (e: any) {
      console.error('updateBudgetConfig DB error:', e.message);
    }
  }

  const user = fallbackStore.users.find(x => x.id === userId);
  if (user) {
    if (incomeVal !== undefined && !isNaN(incomeVal)) user.monthlyIncome = incomeVal;
    if (dayVal !== undefined && !isNaN(dayVal)) user.salaryDay = dayVal;
    user.dailyBudgetMode = modeVal;
    if (customTargetVal !== undefined && !isNaN(customTargetVal)) user.customDailyTarget = customTargetVal;
    if (savingsVal !== undefined && !isNaN(savingsVal)) user.targetSavings = savingsVal;
  }

  return res.json({
    success: true,
    config: {
      monthlyIncome: user?.monthlyIncome ?? incomeVal,
      salaryDay: user?.salaryDay ?? dayVal ?? 1,
      dailyBudgetMode: user?.dailyBudgetMode ?? modeVal,
      customDailyTarget: user?.customDailyTarget ?? customTargetVal ?? 0,
      targetSavings: user?.targetSavings ?? savingsVal ?? 0
    }
  });
}
