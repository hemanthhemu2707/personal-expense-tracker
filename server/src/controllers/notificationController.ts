// ============================================================================
// NOTIFICATION & EMAIL CONFIGURATION CONTROLLER
// REST API handlers for email settings, test dispatches, logs, & HTML previews
// ============================================================================

import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import {
  getUserEmailConfig,
  saveUserEmailConfig,
  triggerTestEmail,
  getEmailLogs,
  getTemplatePreview,
  triggerDailyDigest,
  checkAndDispatchDueEmails
} from '../services/emailService';
import {
  getVapidPublicKey,
  savePushSubscription,
  removePushSubscription,
  sendTestPushToUser,
  checkAndDispatchDuePushNotifications
} from '../services/pushNotificationService';
import { EmailTriggerType } from '@expense-tracker/shared';

/**
 * GET /api/notifications/vapid-key
 * Returns public VAPID key for client push subscription
 */
export async function getVapidKeyHandler(req: any, res: Response) {
  return res.json({ publicKey: getVapidPublicKey() });
}

/**
 * POST /api/notifications/push-subscribe
 * Saves device Web Push subscription and interval preference to server
 */
export async function subscribePushHandler(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const { endpoint, keys, intervalMinutes = 10, appName = 'FinTracker', enabled = true, userAgent } = req.body;

  if (!endpoint || !keys || !keys.p256dh || !keys.auth) {
    return res.status(400).json({ error: 'Invalid push subscription payload' });
  }

  try {
    const sub = await savePushSubscription({
      userId,
      endpoint,
      keys,
      intervalMinutes: Number(intervalMinutes) || 10,
      appName,
      enabled,
      userAgent: userAgent || req.headers['user-agent']
    });

    return res.json({
      message: 'Push subscription saved to server successfully',
      subscription: sub
    });
  } catch (err: any) {
    console.error('subscribePushHandler error:', err.message);
    return res.status(500).json({ error: 'Failed to save push subscription' });
  }
}

/**
 * POST /api/notifications/push-unsubscribe
 */
export async function unsubscribePushHandler(req: AuthenticatedRequest, res: Response) {
  const { endpoint } = req.body;
  if (!endpoint) {
    return res.status(400).json({ error: 'Endpoint is required' });
  }

  try {
    const removed = await removePushSubscription(endpoint);
    return res.json({ success: removed, message: 'Unsubscribed from push notifications' });
  } catch (err: any) {
    console.error('unsubscribePushHandler error:', err.message);
    return res.status(500).json({ error: 'Failed to remove push subscription' });
  }
}

/**
 * POST /api/notifications/push-test
 * Dispatches an immediate real Web Push test to user's registered devices
 */
export async function testPushHandler(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const { appName = 'FinTracker' } = req.body;

  try {
    const result = await sendTestPushToUser(userId, appName);
    return res.json(result);
  } catch (err: any) {
    console.error('testPushHandler error:', err.message);
    return res.status(500).json({ error: `Push test failed: ${err.message}` });
  }
}

/**
 * POST or GET /api/notifications/push-cron
 * Cron runner endpoint to check and send due push reminders
 */
export async function cronPushHandler(req: any, res: Response) {
  try {
    const result = await checkAndDispatchDuePushNotifications();
    return res.json({ success: true, ...result });
  } catch (err: any) {
    console.error('cronPushHandler error:', err.message);
    return res.status(500).json({ error: 'Failed to process push notifications cron' });
  }
}

/**
 * POST or GET /api/notifications/daily-cron
 * Cron runner endpoint to evaluate and dispatch due daily digest and EMI emails
 */
export async function cronDailyEmailHandler(req: any, res: Response) {
  try {
    const result = await checkAndDispatchDueEmails();
    return res.json({ success: true, ...result });
  } catch (err: any) {
    console.error('cronDailyEmailHandler error:', err.message);
    return res.status(500).json({ error: 'Failed to process daily email cron' });
  }
}

/**
 * GET /api/notifications/config
 */
export async function getEmailConfig(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  try {
    const config = await getUserEmailConfig(userId);
    return res.json(config);
  } catch (err: any) {
    console.error('getEmailConfig error:', err.message);
    return res.status(500).json({ error: 'Failed to retrieve email configuration' });
  }
}

/**
 * PUT /api/notifications/config
 */
export async function updateEmailConfig(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const updates = req.body;

  try {
    const updated = await saveUserEmailConfig(userId, updates);
    return res.json({
      message: 'Email notification preferences updated successfully',
      config: updated
    });
  } catch (err: any) {
    console.error('updateEmailConfig error:', err.message);
    return res.status(500).json({ error: 'Failed to save email configuration' });
  }
}

/**
 * POST /api/notifications/test
 * Body: { triggerType: EmailTriggerType, targetEmail?: string }
 */
export async function sendTestNotification(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const { triggerType = 'DAILY_DIGEST', targetEmail } = req.body;

  try {
    const log = await triggerTestEmail(userId, triggerType as EmailTriggerType, targetEmail);
    return res.json({
      message: `Test email (${triggerType}) triggered successfully`,
      log
    });
  } catch (err: any) {
    console.error('sendTestNotification error:', err.message);
    return res.status(500).json({ error: `Failed to trigger test notification: ${err.message}` });
  }
}

/**
 * GET /api/notifications/logs
 */
export async function getEmailLogsHandler(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  try {
    const logs = await getEmailLogs(userId);
    return res.json(logs);
  } catch (err: any) {
    console.error('getEmailLogsHandler error:', err.message);
    return res.status(500).json({ error: 'Failed to retrieve notification logs' });
  }
}

/**
 * GET /api/notifications/preview/:type
 */
export async function getTemplatePreviewHandler(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const { type } = req.params;

  try {
    const preview = await getTemplatePreview(userId, type as EmailTriggerType);
    return res.json(preview);
  } catch (err: any) {
    console.error('getTemplatePreviewHandler error:', err.message);
    return res.status(500).json({ error: 'Failed to render template preview' });
  }
}

/**
 * POST /api/notifications/trigger-digest
 */
export async function triggerDailyDigestHandler(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  try {
    const log = await triggerDailyDigest(userId);
    return res.json({
      message: 'Daily financial digest triggered',
      log
    });
  } catch (err: any) {
    console.error('triggerDailyDigestHandler error:', err.message);
    return res.status(500).json({ error: 'Failed to send daily digest' });
  }
}
