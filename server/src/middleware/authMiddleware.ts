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

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    try {
      const decoded = jwt.verify(token, ENV.JWT_SECRET) as { id: number; email: string };
      req.user = decoded;
      return next();
    } catch (err) {
      return res.status(401).json({ error: 'Session expired or invalid token. Please sign in.' });
    }
  }

  return res.status(401).json({ error: 'Authentication required. Please sign in.' });
}
