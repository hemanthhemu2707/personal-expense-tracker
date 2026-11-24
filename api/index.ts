import app from '../server/src/app';
import { initializeDatabase, isDbActive } from '../server/src/config/db';
import { checkAndDispatchDuePushNotifications } from '../server/src/services/pushNotificationService';

let isDbInitialized = false;

export default async function handler(req: any, res: any) {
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
  checkAndDispatchDuePushNotifications().catch(() => {});

  return app(req, res);
}
