import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { getPool, isDbActive, fallbackStore, sql } from '../config/db';
import { ENV } from '../config/env';
import { AuthenticatedRequest } from '../middleware/authMiddleware';

export async function login(req: Request, res: Response) {
  const { email, password } = req.body;
  const userEmail = email || 'admin@expensetracker.local';

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        const result = await pool.request()
          .input('Email', sql.NVarChar, userEmail)
          .query('SELECT TOP 1 * FROM Users WHERE Email = @Email');

        if (result.recordset.length > 0) {
          const user = result.recordset[0];
          const token = jwt.sign({ id: user.Id, email: user.Email }, ENV.JWT_SECRET, { expiresIn: '30d' });
          return res.json({
            success: true,
            token,
            user: {
              id: user.Id,
              email: user.Email,
              monthlyIncome: Number(user.MonthlyIncome),
              createdAt: user.CreatedAt
            }
          });
        }
      }
    } catch (err: any) {
      console.error('Login DB error:', err.message);
    }
  }

  // Fallback store login
  const fallbackUser = fallbackStore.users.find(u => u.email === userEmail) || fallbackStore.users[0];
  const token = jwt.sign({ id: fallbackUser.id, email: fallbackUser.email }, ENV.JWT_SECRET, { expiresIn: '30d' });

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
          .query('SELECT TOP 1 Id, Email, MonthlyIncome, CreatedAt FROM Users WHERE Id = @UserId');

        if (result.recordset.length > 0) {
          const u = result.recordset[0];
          return res.json({
            id: u.Id,
            email: u.Email,
            monthlyIncome: Number(u.MonthlyIncome),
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
          .query('UPDATE Users SET MonthlyIncome = @MonthlyIncome WHERE Id = @UserId');
      }
    } catch (e) {}
  }

  const user = fallbackStore.users.find(x => x.id === userId);
  if (user) {
    user.monthlyIncome = incomeVal;
  }

  return res.json({ success: true, monthlyIncome: incomeVal });
}
