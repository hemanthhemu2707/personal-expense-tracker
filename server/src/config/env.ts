import dotenv from 'dotenv';
import path from 'path';

// Load .env from server or workspace root
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

export const ENV = {
  PORT: parseInt(process.env.PORT || '5000', 10),
  NODE_ENV: process.env.NODE_ENV || 'development',
  JWT_SECRET: process.env.JWT_SECRET || 'super-secret-jwt-key-expensetracker-2026',
  
  // Database Configuration for MSSQL (Defaulting to user's db details)
  DB_SERVER: process.env.DB_SERVER || 'db68614.public.databaseasp.net',
  DB_PORT: parseInt(process.env.DB_PORT || '1433', 10),
  DB_NAME: process.env.DB_NAME || 'db68614',
  DB_USER: process.env.DB_USER || 'db68614',
  DB_PASSWORD: process.env.DB_PASSWORD || 'Wi3#?Mk7x2N=',
  DB_ENCRYPT: process.env.DB_ENCRYPT !== 'false',
  DB_TRUST_CERT: process.env.DB_TRUST_CERT !== 'false',
  DB_TIMEOUT: parseInt(process.env.DB_TIMEOUT || '10000', 10)
};
