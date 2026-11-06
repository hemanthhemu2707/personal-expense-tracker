import app from '../server/src/app';
import { initializeDatabase } from '../server/src/config/db';

let isDbInitialized = false;

export default async function handler(req: any, res: any) {
  if (!isDbInitialized) {
    try {
      await initializeDatabase();
    } catch (err) {
      console.warn('Vercel serverless DB initialization notice:', err);
    }
    isDbInitialized = true;
  }
  return app(req, res);
}
