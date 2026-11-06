import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ENV } from '../config/env';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: number;
    email: string;
  };
}

export function authMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  // Zero-friction mode: If token is provided, verify it; otherwise default to admin user (Id: 1)
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    try {
      const decoded = jwt.verify(token, ENV.JWT_SECRET) as { id: number; email: string };
      req.user = decoded;
      return next();
    } catch (err) {
      // If token expired/invalid, fallback to default admin user for frictionless experience
      req.user = { id: 1, email: 'admin@expensetracker.local' };
      return next();
    }
  }

  // Frictionless local single-user default
  req.user = { id: 1, email: 'admin@expensetracker.local' };
  next();
}
