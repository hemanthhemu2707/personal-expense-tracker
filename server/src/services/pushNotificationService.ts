// ============================================================================
// SERVER-SIDE WEB PUSH NOTIFICATION SERVICE
// Dispatches real background push messages via Apple APNs (iOS 16.4+ PWA)
// and Google FCM (Android Chrome) with VAPID signatures even when app is closed.
// ============================================================================

import fs from 'fs';
import path from 'path';

// Production VAPID Configuration
export const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || 'BORgTDd36mHJAjMt6SPEugvOFyQZ1EDmWQVsf45Shb1BiyLUZnIXVxWcRoHfOo5fHqibwcHwsKHCb5hSWUpzmIk';
export const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || '562erFHr58HP_U0jG8i5psDekv8zrJK4AN5Df1Y_ISU';
export const VAPID_SUBJECT = process.env.VAPID_SUBJECT || 'mailto:support@fintracker.app';

// Safe dynamic loader for web-push (works across CommonJS, ESM, and Vercel Serverless)
let webpush: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const wp = require('web-push');
  webpush = wp.default || wp;
  if (webpush && typeof webpush.setVapidDetails === 'function') {
    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  }
} catch (e) {
  console.warn('VAPID setup notice:', e);
}

export interface StoredPushSubscription {
  id: string;
  userId: number;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  intervalMinutes: number;
  appName: string;
  enabled: boolean;
  createdAt: string;
  lastSentAt?: string;
  userAgent?: string;
}

// In-memory + JSON file backup store for subscriptions (/tmp on Vercel serverless)
const STORAGE_FILE = process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
  ? path.resolve('/tmp', 'push_subscriptions.json')
  : path.resolve(__dirname, '../../data/push_subscriptions.json');
let subscriptionsMemory: StoredPushSubscription[] = [];

// Load persisted subscriptions from disk on startup
function loadSubscriptionsFromDisk(): StoredPushSubscription[] {
  try {
    if (fs.existsSync(STORAGE_FILE)) {
      const raw = fs.readFileSync(STORAGE_FILE, 'utf-8');
      return JSON.parse(raw) || [];
    }
  } catch (e) {
    console.warn('Could not read push_subscriptions.json:', e);
  }
  return [];
}

function saveSubscriptionsToDisk() {
  try {
    const dir = path.dirname(STORAGE_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(STORAGE_FILE, JSON.stringify(subscriptionsMemory, null, 2), 'utf-8');
  } catch (e) {
    console.warn('Could not save push_subscriptions.json:', e);
  }
}

// Initialize memory store
subscriptionsMemory = loadSubscriptionsFromDisk();

export function getVapidPublicKey(): string {
  return VAPID_PUBLIC_KEY;
}

export async function savePushSubscription(sub: {
  userId: number;
  endpoint: string;
  keys: { p256dh: string; auth: string };
  intervalMinutes?: number;
  appName?: string;
  enabled?: boolean;
  userAgent?: string;
}): Promise<StoredPushSubscription> {
  const existingIdx = subscriptionsMemory.findIndex(
    (s) => s.endpoint === sub.endpoint || (s.userId === sub.userId && s.keys.p256dh === sub.keys.p256dh)
  );

  const entry: StoredPushSubscription = {
    id: existingIdx >= 0 ? subscriptionsMemory[existingIdx].id : `sub_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    userId: sub.userId,
    endpoint: sub.endpoint,
    keys: sub.keys,
    intervalMinutes: sub.intervalMinutes && sub.intervalMinutes > 0 ? Number(sub.intervalMinutes) : 10,
    appName: sub.appName || 'FinTracker',
    enabled: sub.enabled !== undefined ? sub.enabled : true,
    createdAt: existingIdx >= 0 ? subscriptionsMemory[existingIdx].createdAt : new Date().toISOString(),
    lastSentAt: existingIdx >= 0 ? subscriptionsMemory[existingIdx].lastSentAt : undefined,
    userAgent: sub.userAgent,
  };

  if (existingIdx >= 0) {
    subscriptionsMemory[existingIdx] = entry;
  } else {
    subscriptionsMemory.push(entry);
  }

  saveSubscriptionsToDisk();
  return entry;
}

export async function removePushSubscription(endpoint: string): Promise<boolean> {
  const initialLen = subscriptionsMemory.length;
  subscriptionsMemory = subscriptionsMemory.filter((s) => s.endpoint !== endpoint);
  if (subscriptionsMemory.length !== initialLen) {
    saveSubscriptionsToDisk();
    return true;
  }
  return false;
}

export function getUserSubscriptions(userId: number): StoredPushSubscription[] {
  return subscriptionsMemory.filter((s) => s.userId === userId && s.enabled);
}

/**
 * Sends a push payload to a specific client subscription.
 * Automatically cleans up invalid / expired tokens (HTTP 410 / 404).
 */
export async function sendPushToSubscription(
  sub: StoredPushSubscription,
  payload: { title: string; body: string; url?: string }
): Promise<boolean> {
  const pushSubscription = {
    endpoint: sub.endpoint,
    keys: {
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
    },
  };

  const payloadString = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || '/',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    timestamp: Date.now(),
  });

  try {
    if (!webpush || typeof webpush.sendNotification !== 'function') {
      console.warn('Web Push library not initialized');
      return false;
    }
    await webpush.sendNotification(pushSubscription, payloadString, {
      TTL: 60 * 60 * 24, // 24 hours
      urgency: 'high',
    });

    // Update lastSentAt
    sub.lastSentAt = new Date().toISOString();
    saveSubscriptionsToDisk();
    return true;
  } catch (error: any) {
    console.error(`Web Push error for endpoint ${sub.endpoint.slice(0, 30)}...:`, error?.statusCode || error?.message);
    // If endpoint is expired or uninstalled, prune it
    if (error?.statusCode === 410 || error?.statusCode === 404) {
      await removePushSubscription(sub.endpoint);
    }
    return false;
  }
}

/**
 * Dispatches a test notification to all active devices of a user.
 */
export async function sendTestPushToUser(
  userId: number,
  appName = 'FinTracker'
): Promise<{ success: boolean; count: number; error?: string }> {
  const userSubs = getUserSubscriptions(userId);
  if (userSubs.length === 0) {
    return {
      success: false,
      count: 0,
      error: 'No active device push subscription found. Enable notifications and allow permissions on your device.',
    };
  }

  let sentCount = 0;
  for (const sub of userSubs) {
    const ok = await sendPushToSubscription(sub, {
      title: `🔔 ${appName}: Lock-Screen Push Test`,
      body: `Push notifications are active! You will receive automatic expense reminders even when FinTracker is closed.`,
      url: '/',
    });
    if (ok) sentCount++;
  }

  return {
    success: sentCount > 0,
    count: sentCount,
  };
}

/**
 * Checks all active subscriptions and sends background push notifications
 * if their configured interval (e.g. 5, 10, 15, 30 min) has elapsed.
 */
export async function checkAndDispatchDuePushNotifications(): Promise<{ checked: number; sent: number }> {
  const now = Date.now();
  let sent = 0;

  for (const sub of subscriptionsMemory) {
    if (!sub.enabled) continue;

    const intervalMinutes = Math.max(1, sub.intervalMinutes || 10);
    const intervalMs = intervalMinutes * 60 * 1000;
    const lastSentTime = sub.lastSentAt ? new Date(sub.lastSentAt).getTime() : 0;

    // Check if interval elapsed
    if (now - lastSentTime >= intervalMs) {
      const messages = [
        {
          title: `⚡ ${sub.appName}: Quick Expense Check`,
          body: `Did you buy snacks, groceries, or make any UPI payments recently? Tap to log in 5 seconds!`,
        },
        {
          title: `🎯 ${sub.appName}: Daily Budget Pacing`,
          body: `Track your daily outflows to protect your safe salary runway and stay ahead of your weekly cap.`,
        },
        {
          title: `💎 ${sub.appName}: Financial Health Check`,
          body: `Consistent logging builds wealth! Tap to review your transaction ledger today.`,
        },
      ];
      const pick = messages[Math.floor(Math.random() * messages.length)];

      const ok = await sendPushToSubscription(sub, pick);
      if (ok) sent++;
    }
  }

  return { checked: subscriptionsMemory.length, sent };
}

// Background Cron Runner for local / long-running server
let cronInterval: NodeJS.Timeout | null = null;
export function startPushCronRunner() {
  if (cronInterval) return;
  // Check every 60 seconds
  cronInterval = setInterval(async () => {
    try {
      await checkAndDispatchDuePushNotifications();
    } catch (e) {
      console.warn('Error in push notification cron runner:', e);
    }
  }, 60 * 1000);
}
