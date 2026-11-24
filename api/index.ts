import app from '../server/src/app';
import { initializeDatabase, isDbActive } from '../server/src/config/db';
import { checkAndDispatchDuePushNotifications } from '../server/src/services/pushNotificationService';

let isDbInitialized = false;

export default async function handler(req: any, res: any) {
  try {
    if (!isDbInitialized || !isDbActive()) {
      try {
        const ok = await initializeDatabase();
        if (ok) {
          isDbInitialized = true;
        }
      } catch (err) {
        console.warn('Vercel serverless DB initialization notice:', err);
      }
    }

    // Trigger non-blocking check for due background push notifications
    try {
      checkAndDispatchDuePushNotifications().catch(() => {});
    } catch {}

    return app(req, res);
  } catch (err: any) {
    console.error('Fatal API handler error:', err);
    return res.status(500).json({
      error: 'Serverless execution error',
      message: err?.message,
      stack: process.env.NODE_ENV === 'production' ? undefined : err?.stack
    });
  }
}
