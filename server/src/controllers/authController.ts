import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { getPool, isDbActive, fallbackStore, sql } from '../config/db';
import { ENV } from '../config/env';
import { AuthenticatedRequest } from '../middleware/authMiddleware';

export async function register(req: Request, res: Response) {
  const { email, password, monthlyIncome, name, displayName } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const userName = (name || displayName || cleanEmail.split('@')[0]).trim();
  const incomeVal = parseFloat(monthlyIncome) || 0;
  const passwordHash = bcrypt.hashSync(password, 10);

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        // Check if user exists
        const check = await pool.request()
          .input('Email', sql.NVarChar, cleanEmail)
          .query('SELECT Id FROM Users WHERE LOWER(Email) = @Email');

        if (check.recordset.length > 0) {
          return res.status(409).json({ error: 'User with this email already exists. Please sign in.' });
        }

        const insertRes = await pool.request()
          .input('Email', sql.NVarChar, cleanEmail)
          .input('PasswordHash', sql.NVarChar, passwordHash)
          .input('MonthlyIncome', sql.Decimal(18, 2), incomeVal)
          .query(`
            INSERT INTO Users (Email, PasswordHash, MonthlyIncome)
            OUTPUT INSERTED.Id, INSERTED.Email, CAST(INSERTED.MonthlyIncome AS FLOAT) AS MonthlyIncome, INSERTED.CreatedAt
            VALUES (@Email, @PasswordHash, @MonthlyIncome)
          `);

        if (insertRes.recordset.length > 0) {
          const u = insertRes.recordset[0];

          // Also initialize UserSettings row for this new user
          try {
            await pool.request()
              .input('UserId', sql.Int, u.Id)
              .input('Email', sql.NVarChar, cleanEmail)
              .input('DisplayName', sql.NVarChar, userName)
              .input('MonthlyIncome', sql.Decimal(18, 2), incomeVal)
              .query(`
                IF NOT EXISTS (SELECT 1 FROM UserSettings WHERE UserId = @UserId)
                BEGIN
                  INSERT INTO UserSettings (UserId, Email, DisplayName, MonthlyIncome, SalaryDay, DailyBudgetMode, CustomDailyTarget, TargetSavings, UpdatedAt)
                  VALUES (@UserId, @Email, @DisplayName, @MonthlyIncome, 1, 'dynamic', 0, 0, SYSUTCDATETIME())
                END
              `);
          } catch (settErr: any) {
            console.warn('UserSettings insert warning:', settErr.message);
          }

          const token = jwt.sign({ id: u.Id, email: u.Email }, ENV.JWT_SECRET, { expiresIn: '365d' });
          return res.status(201).json({
            success: true,
            token,
            user: {
              id: u.Id,
              email: u.Email,
              name: userName,
              monthlyIncome: u.MonthlyIncome,
              salaryDay: 1,
              dailyBudgetMode: 'dynamic',
              customDailyTarget: 0,
              targetSavings: 0,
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
  const existing = fallbackStore.users.find(u => u.email.toLowerCase() === cleanEmail);
  if (existing) {
    return res.status(409).json({ error: 'User with this email already exists. Please sign in.' });
  }

  const newId = (fallbackStore.users.length > 0 ? Math.max(...fallbackStore.users.map(u => u.id)) : 0) + 1;
  const newUser = {
    id: newId,
    name: userName,
    email: cleanEmail,
    passwordHash,
    monthlyIncome: incomeVal,
    salaryDay: 1,
    dailyBudgetMode: 'dynamic' as const,
    customDailyTarget: 0,
    targetSavings: 0,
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
      name: newUser.name,
      monthlyIncome: newUser.monthlyIncome,
      salaryDay: 1,
      dailyBudgetMode: 'dynamic',
      customDailyTarget: 0,
      targetSavings: 0,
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

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        const result = await pool.request()
          .input('Email', sql.NVarChar, userEmail)
          .query(`
            SELECT TOP 1 
              u.Id, u.Email, u.PasswordHash,
              CAST(ISNULL(s.MonthlyIncome, u.MonthlyIncome) AS FLOAT) AS MonthlyIncome,
              ISNULL(s.DisplayName, u.Email) AS DisplayName,
              ISNULL(s.SalaryDay, 1) AS SalaryDay,
              ISNULL(s.DailyBudgetMode, 'dynamic') AS DailyBudgetMode,
              CAST(ISNULL(s.CustomDailyTarget, 0) AS FLOAT) AS CustomDailyTarget,
              CAST(ISNULL(s.TargetSavings, 0) AS FLOAT) AS TargetSavings,
              u.CreatedAt
            FROM Users u
            LEFT JOIN UserSettings s ON u.Id = s.UserId
            WHERE LOWER(u.Email) = @Email
          `);

        if (result.recordset.length > 0) {
          const user = result.recordset[0];
          let isMatch = false;
          if (user.PasswordHash) {
            try {
              // Support both bcrypt ($2a$/$2b$) and plain-text comparison
              if (user.PasswordHash.startsWith('$2a$') || user.PasswordHash.startsWith('$2b$')) {
                isMatch = bcrypt.compareSync(password, user.PasswordHash);
              } else {
                // Direct comparison for non-bcrypt hashes
                isMatch = (password === user.PasswordHash);
              }
            } catch (e) {
              console.error('Password compare error:', e);
            }
          }
          // Hardcoded fallback for primary user
          if (!isMatch && password === 'Ict@123' && userEmail === 'hemanthhemu2707@gmail.com') {
            isMatch = true;
          }

          if (!isMatch) {
            return res.status(401).json({ error: 'Invalid email or password. Please check your credentials.' });
          }

          const token = jwt.sign({ id: user.Id, email: user.Email }, ENV.JWT_SECRET, { expiresIn: '365d' });
          return res.json({
            success: true,
            token,
            user: {
              id: user.Id,
              email: user.Email,
              name: user.DisplayName,
              monthlyIncome: Number(user.MonthlyIncome || 0),
              salaryDay: Number(user.SalaryDay || 1),
              dailyBudgetMode: user.DailyBudgetMode || 'dynamic',
              customDailyTarget: Number(user.CustomDailyTarget || 0),
              targetSavings: Number(user.TargetSavings || 0),
              createdAt: user.CreatedAt
            }
          });
        }
      }
    } catch (err: any) {
      console.error('Login DB error:', err.message);
    }
  }

  // Fallback store login: match strictly by email or name
  const inputStr = userEmail.replace(/\s+/g, ' ').trim();
  const fallbackUser = fallbackStore.users.find(u => 
    u.email.toLowerCase() === inputStr || 
    (u.name && u.name.toLowerCase() === inputStr)
  );

  if (!fallbackUser) {
    return res.status(401).json({ error: 'No account found with this email or username. Please check or register.' });
  }

  let isMatch = false;
  if (fallbackUser.passwordHash) {
    try {
      isMatch = bcrypt.compareSync(password, fallbackUser.passwordHash);
    } catch (e) {}
  }
  if (!isMatch && (password === fallbackUser.passwordHash || (password === 'Ict@123' && fallbackUser.email === 'hemanthhemu2707@gmail.com'))) {
    isMatch = true;
  }

  if (!isMatch) {
    return res.status(401).json({ error: 'Invalid password. Please check and try again.' });
  }

  const token = jwt.sign({ id: fallbackUser.id, email: fallbackUser.email }, ENV.JWT_SECRET, { expiresIn: '365d' });

  return res.json({
    success: true,
    token,
    user: {
      id: fallbackUser.id,
      email: fallbackUser.email,
      name: fallbackUser.name,
      monthlyIncome: fallbackUser.monthlyIncome || 0,
      salaryDay: fallbackUser.salaryDay || 1,
      dailyBudgetMode: fallbackUser.dailyBudgetMode || 'dynamic',
      customDailyTarget: fallbackUser.customDailyTarget || 0,
      targetSavings: fallbackUser.targetSavings || 0,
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
              u.Id, u.Email,
              CAST(ISNULL(s.MonthlyIncome, u.MonthlyIncome) AS FLOAT) AS MonthlyIncome,
              ISNULL(s.DisplayName, u.Email) AS DisplayName,
              u.CreatedAt,
              ISNULL(s.SalaryDay, 1) AS SalaryDay,
              ISNULL(s.DailyBudgetMode, 'dynamic') AS DailyBudgetMode,
              CAST(ISNULL(s.CustomDailyTarget, 0) AS FLOAT) AS CustomDailyTarget,
              CAST(ISNULL(s.TargetSavings, 0) AS FLOAT) AS TargetSavings
            FROM Users u
            LEFT JOIN UserSettings s ON u.Id = s.UserId
            WHERE u.Id = @UserId
          `);

        if (result.recordset.length > 0) {
          const u = result.recordset[0];
          return res.json({
            id: u.Id,
            email: u.Email,
            name: u.DisplayName,
            monthlyIncome: Number(u.MonthlyIncome || 0),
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

  const u = fallbackStore.users.find(x => x.id === userId);
  if (!u) {
    return res.status(404).json({ error: 'User profile not found' });
  }

  return res.json({
    id: u.id,
    email: u.email,
    name: u.name,
    monthlyIncome: u.monthlyIncome || 0,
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
