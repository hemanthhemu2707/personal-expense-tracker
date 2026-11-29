import dotenv from 'dotenv';
import path from 'path';

// Load .env from server or workspace root
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

export const ENV = {
  PORT: parseInt(process.env.PORT || '5000', 10),
  NODE_ENV: process.env.NODE_ENV || 'development',
  JWT_SECRET: process.env.JWT_SECRET || 'super-secret-jwt-key-expensetracker-2026',
  
  // Database Engine & Credentials (Defaulting to Zoophost PostgreSQL)
  DB_TYPE: process.env.DB_TYPE || 'postgres',
  POSTGRES_URL: (process.env.DATABASE_URL || process.env.POSTGRES_URL || 'postgres://postgres:B44eE1ImnPe14r3shfqwyedvsHtRz6E7nKgaCGXzDaYdbxhIBWmKpENC0cB4KQhE@5.231.2.131:54320/postgres').trim(),

  // Fallback Database Configuration for MSSQL
  DB_SERVER: process.env.DB_SERVER || 'db66657.public.databaseasp.net',
  DB_PORT: parseInt(process.env.DB_PORT || '1433', 10),
  DB_NAME: process.env.DB_NAME || 'db66657',
  DB_USER: process.env.DB_USER || 'db66657',
  DB_PASSWORD: process.env.DB_PASSWORD || 'Yj5@c-N97Ea=',
  DB_ENCRYPT: process.env.DB_ENCRYPT !== 'false',
  DB_TRUST_CERT: process.env.DB_TRUST_CERT !== 'false',
  DB_TIMEOUT: parseInt(process.env.DB_TIMEOUT || '15000', 10)
};
