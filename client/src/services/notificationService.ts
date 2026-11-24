export interface NotificationConfig {
  enabled: boolean;
  intervalMinutes: number; // 5, 10, 15, 30, 60, or any custom minutes
  soundEnabled: boolean;
  vibrateEnabled: boolean;
  triggers: {
    dailyTargetPacing: boolean;
    pendingExpenseReminder: boolean;
    salaryRunwayBrief: boolean;
    disciplineStreak: boolean;
  };
  lastSentTimestamp?: number;
}

export interface InAppNotificationPayload {
  title: string;
  body: string;
  timestamp: number;
}

const STORAGE_KEY = 'fintracker_notifications_config_v2';
const HISTORY_KEY = 'fintracker_notifications_history_v1';

export const INTERVAL_PRESETS = [5, 10, 15, 30, 60, 180];

export function getSavedNotificationConfig(): NotificationConfig {
  if (typeof window === 'undefined') {
    return {
      enabled: false,
      intervalMinutes: 10,
      soundEnabled: true,
      vibrateEnabled: true,
      triggers: {
        dailyTargetPacing: true,
        pendingExpenseReminder: true,
        salaryRunwayBrief: true,
        disciplineStreak: true,
      },
    };
  }

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      return JSON.parse(saved);
    }
  } catch {}

  return {
    enabled: false,
    intervalMinutes: 10,
    soundEnabled: true,
    vibrateEnabled: true,
    triggers: {
      dailyTargetPacing: true,
      pendingExpenseReminder: true,
      salaryRunwayBrief: true,
      disciplineStreak: true,
    },
  };
}

export function saveNotificationConfig(config: NotificationConfig) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  window.dispatchEvent(new CustomEvent('fintracker_notifications_config_changed', { detail: config }));
}

export function getNotificationHistory(): InAppNotificationPayload[] {
  if (typeof window === 'undefined') return [];
  try {
    const saved = localStorage.getItem(HISTORY_KEY);
    if (saved) return JSON.parse(saved);
  } catch {}
  return [];
}

export function appendNotificationHistory(item: InAppNotificationPayload) {
  if (typeof window === 'undefined') return;
  try {
    const list = getNotificationHistory();
    const updated = [item, ...list].slice(0, 20); // Keep last 20
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch {}
}

export function isPushNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermissionStatus(): NotificationPermission | 'unsupported' {
  if (!isPushNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!isPushNotificationSupported()) return false;
  try {
    const perm = await Notification.requestPermission();
    return perm === 'granted';
  } catch (err) {
    console.warn('Error requesting notification permission:', err);
    return false;
  }
}

/**
 * Synthesizes a soft, pleasant double-tone notification chime via Web Audio API.
 */
export function playNotificationChime() {
  if (typeof window === 'undefined') return;
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const now = ctx.currentTime;

    // Tone 1: 587.33 Hz (D5)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, now);
    gain1.gain.setValueAtTime(0.18, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.32);

    // Tone 2: 880 Hz (A5 - harmonic fifth)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(880, now + 0.1);
    gain2.gain.setValueAtTime(0.24, now + 0.1);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.1);
    osc2.stop(now + 0.55);
  } catch {}
}

/**
 * Triggers native haptic vibration if supported on phone / browser.
 */
export function triggerNotificationVibration() {
  if (typeof window === 'undefined') return;
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([120, 60, 180]);
    }
  } catch {}
}

/**
 * Dispatches an app notification: native OS push notification + in-app dynamic banner + chime + vibration.
 */
export async function sendAppNotification(
  title: string,
  body: string,
  options?: { tag?: string; requireInteraction?: boolean }
) {
  const config = getSavedNotificationConfig();

  // Play audio chime if enabled
  if (config.soundEnabled) {
    playNotificationChime();
  }

  // Trigger device vibration if enabled
  if (config.vibrateEnabled) {
    triggerNotificationVibration();
  }

  // Record history
  const payload: InAppNotificationPayload = { title, body, timestamp: Date.now() };
  appendNotificationHistory(payload);

  // 1. Dispatch In-App Banner Event (Guaranteed delivery when app is open)
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('fintracker_inapp_notification', { detail: payload })
    );
  }

  // 2. Dispatch Native OS / Browser Push Notification
  if (isPushNotificationSupported() && Notification.permission === 'granted') {
    try {
      // If service worker is registered (PWA on iOS / Android / Desktop)
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg && 'showNotification' in reg) {
          await reg.showNotification(title, {
            body,
            icon: '/icon-192.png',
            badge: '/icon-192.png',
            tag: options?.tag || `ft-${Date.now()}`,
            vibrate: [120, 60, 180],
            requireInteraction: options?.requireInteraction || false,
          } as any);
          return;
        }
      }

      // Standard browser Notification API
      new Notification(title, {
        body,
        icon: '/icon-192.png',
        tag: options?.tag || `ft-${Date.now()}`,
      });
    } catch (err) {
      console.warn('Native notification delivery:', err);
    }
  }
}

/**
 * Generates context-aware financial updates based on live ledger metrics.
 */
export function generateContextualNotification(
  metrics?: any,
  appName = 'FinTracker'
): { title: string; body: string } {
  const spentToday = Number(metrics?.spentToday || 0);
  const dailyTarget = Number(metrics?.dailyTarget || 700);
  const remainingDaily = Math.max(0, dailyTarget - spentToday);
  const daysToSalary = metrics?.salaryCycle?.remainingDaysToSalary || 9;
  const safeDailyRunway = Number(metrics?.dailySalaryRunway || 2789);

  const messages: { title: string; body: string }[] = [];

  // Message 1: Daily Target Pacing
  if (spentToday === 0) {
    messages.push({
      title: `🎯 ${appName}: Daily Budget Prime`,
      body: `Zero expenses logged today! You have ₹${dailyTarget.toLocaleString('en-IN')} safe buffer remaining for today.`,
    });
  } else if (spentToday <= dailyTarget) {
    const pct = Math.round((spentToday / dailyTarget) * 100);
    messages.push({
      title: `🎯 ${appName}: Daily Target Pacing`,
      body: `₹${spentToday.toLocaleString('en-IN')} spent today (${pct}%). ₹${remainingDaily.toLocaleString('en-IN')} left to stay on target.`,
    });
  } else {
    messages.push({
      title: `⚠️ ${appName}: Daily Ceiling Alert`,
      body: `Daily budget exceeded by ₹${(spentToday - dailyTarget).toLocaleString('en-IN')}. Compensate tomorrow to stay on track!`,
    });
  }

  // Message 2: Pending Expense Check
  messages.push({
    title: `⚡ ${appName}: Quick Expense Check`,
    body: `Did you buy snacks, groceries, or make any UPI payments recently? Tap (+) to log in 5 seconds.`,
  });

  // Message 3: Salary Runway Status
  messages.push({
    title: `💰 ${appName}: Salary Runway Brief`,
    body: `Safe daily velocity is ₹${safeDailyRunway.toLocaleString('en-IN')}/day with ${daysToSalary} days to payday.`,
  });

  // Message 4: Financial Discipline Milestone
  messages.push({
    title: `✨ ${appName}: Financial Health`,
    body: `Disciplined expense logging keeps your monthly savings growing. Tap to review today's spending velocity!`,
  });

  const pick = messages[Math.floor(Math.random() * messages.length)];
  return pick;
}

// Global scheduler timer references
let schedulerIntervalId: any = null;
let visibilityHandler: any = null;
let configChangeHandler: any = null;

export function startNotificationScheduler(
  getMetricsFn: () => any,
  getAppNameFn: () => string
) {
  if (typeof window === 'undefined') return;

  // Clean up any existing timers & listeners
  if (schedulerIntervalId) {
    clearInterval(schedulerIntervalId);
    schedulerIntervalId = null;
  }
  if (visibilityHandler) {
    document.removeEventListener('visibilitychange', visibilityHandler);
    visibilityHandler = null;
  }
  if (configChangeHandler) {
    window.removeEventListener('fintracker_notifications_config_changed', configChangeHandler);
    configChangeHandler = null;
  }

  // Listen for config changes from Settings to instantly restart scheduler with new interval
  configChangeHandler = () => {
    startNotificationScheduler(getMetricsFn, getAppNameFn);
  };
  window.addEventListener('fintracker_notifications_config_changed', configChangeHandler);

  const config = getSavedNotificationConfig();
  if (!config.enabled) return;

  const intervalMinutes = Math.max(1, Number(config.intervalMinutes) || 10);
  const intervalMs = intervalMinutes * 60 * 1000;

  // 1. Regular Interval Runner
  schedulerIntervalId = setInterval(() => {
    const currentConfig = getSavedNotificationConfig();
    if (!currentConfig.enabled) {
      if (schedulerIntervalId) clearInterval(schedulerIntervalId);
      return;
    }
    const metrics = getMetricsFn();
    const appName = getAppNameFn();
    const content = generateContextualNotification(metrics, appName);
    sendAppNotification(content.title, content.body);
    saveNotificationConfig({ ...currentConfig, lastSentTimestamp: Date.now() });
  }, intervalMs);

  // 2. On Phone Resume / Visibility Change: check if interval has elapsed since last notification
  visibilityHandler = () => {
    if (document.visibilityState === 'visible') {
      const currentConfig = getSavedNotificationConfig();
      if (!currentConfig.enabled) return;

      const lastSent = currentConfig.lastSentTimestamp || 0;
      const elapsed = Date.now() - lastSent;

      if (elapsed >= intervalMs) {
        const metrics = getMetricsFn();
        const appName = getAppNameFn();
        const content = generateContextualNotification(metrics, appName);
        sendAppNotification(content.title, content.body);
        saveNotificationConfig({ ...currentConfig, lastSentTimestamp: Date.now() });
      }
    }
  };

  document.addEventListener('visibilitychange', visibilityHandler);
}

export function stopNotificationScheduler() {
  if (schedulerIntervalId) {
    clearInterval(schedulerIntervalId);
    schedulerIntervalId = null;
  }
  if (visibilityHandler && typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', visibilityHandler);
    visibilityHandler = null;
  }
  if (configChangeHandler && typeof window !== 'undefined') {
    window.removeEventListener('fintracker_notifications_config_changed', configChangeHandler);
    configChangeHandler = null;
  }
}

/**
 * Triggers an immediate test notification with haptics, chime, in-app banner, and native push.
 */
export async function sendTestNotification(appName = 'FinTracker'): Promise<boolean> {
  const perm = getNotificationPermissionStatus();
  if (perm === 'default') {
    await requestNotificationPermission();
  }

  await sendAppNotification(
    `🔔 ${appName}: Push Notifications Active!`,
    `Notifications are working properly! You will receive financial updates and reminders at your configured interval.`,
    { requireInteraction: true }
  );

  return true;
}
