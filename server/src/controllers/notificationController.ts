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
  triggerDailyDigest
} from '../services/emailService';
import { EmailTriggerType } from '@expense-tracker/shared';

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
