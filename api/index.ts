import app from '../server/src/app';
import { initializeDatabase, isDbActive } from '../server/src/config/db';
import { checkAndDispatchDuePushNotifications } from '../server/src/services/pushNotificationService';
import { checkAndDispatchDueEmails } from '../server/src/services/emailService';

let isDbInitialized = false;
let initPromise: Promise<boolean> | null = null;

export default async function handler(req: any, res: any) {
  try {
    if (!isDbInitialized || !isDbActive()) {
      try {
        // Prevent concurrent DB initialization (cold start race)
        if (!initPromise) {
          initPromise = initializeDatabase().finally(() => { initPromise = null; });
        }
        const ok = await initPromise;
        if (ok) {
          isDbInitialized = true;
        }
      } catch (err) {
        console.warn('Vercel serverless DB initialization notice:', err);
      }
    }

    // Trigger non-blocking check for due background push & email notifications
    try {
      checkAndDispatchDuePushNotifications().catch(() => {});
      checkAndDispatchDueEmails().catch(() => {});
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
