import dotenv from 'dotenv';
import path from 'path';

// Load .env.local and .env from workspace root or server directory
dotenv.config({ path: path.resolve(__dirname, '../../../.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: '.env.local' });
dotenv.config();

export const ENV = {
  PORT: parseInt(process.env.PORT || '5000', 10),
  NODE_ENV: process.env.NODE_ENV || 'development',
  JWT_SECRET: process.env.JWT_SECRET || 'super-secret-jwt-key-expensetracker-2026',
  
  // Dedicated PostgreSQL Engine (Zoophost PostgreSQL 18.7) - MSSQL is strictly disabled
  DB_TYPE: 'postgres' as const,
  POSTGRES_URL: (process.env.DATABASE_URL || process.env.POSTGRES_URL || 'postgres://postgres:B44eE1ImnPe14r3shfqwyedvsHtRz6E7nKgaCGXzDaYdbxhIBWmKpENC0cB4KQhE@5.231.2.131:54320/postgres').trim(),
};
