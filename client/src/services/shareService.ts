import { Expense, TargetMetrics, BankAccount, Loan } from '@expense-tracker/shared';

/**
 * Cross-platform safe mobile text/WhatsApp sharing
 * Avoids blank in-app browser tabs by utilizing Web Share API or native whatsapp:// schema
 */
export async function safeShareText(title: string, text: string) {
  // 1. Try Native Web Share API (Opens iOS / Android native share sheet with WhatsApp)
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({
        title,
        text,
      });
      return;
    } catch (err: any) {
      // User cancelled share or aborted, ignore abort error
      if (err?.name === 'AbortError') return;
    }
  }

  // 2. Mobile deep link to native WhatsApp app
  const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (isMobile) {
    window.location.href = `whatsapp://send?text=${encodeURIComponent(text)}`;
    return;
  }

  // 3. Desktop web browser fallback
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
}

/**
 * Generates formatted text of today's expenses and opens WhatsApp
 */
export function shareDailySummaryToWhatsApp(
  todayExpenses: Expense[],
  metrics: TargetMetrics,
  totalLiquid: number = 0
) {
  const todayStr = new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });

  const spentToday = Math.round(metrics.spentToday || 0);
  const remainingDays = metrics.salaryCycle?.remainingDaysToSalary || metrics.remainingDaysInMonth || 1;
  const safeDaily = Math.round(metrics.dailySalaryRunway || metrics.dailyTarget || 0);
  const target = Math.round(metrics.dailyTarget || 0);
  const buffer = target - spentToday;

  let text = `📊 *FinTracker Daily Summary* (${todayStr})\n\n`;

  if (!todayExpenses || todayExpenses.length === 0) {
    text += `🎉 Zero variable expenses logged today!\n`;
  } else {
    text += `*Today's Spends (${todayExpenses.length}):*\n`;
    todayExpenses.forEach((e, idx) => {
      const cat = e.categoryName || 'General';
      text += `${idx + 1}. ₹${e.amount} - ${e.description || 'Expense'} (${cat})\n`;
    });
  }

  text += `\n───────────────\n`;
  text += `💰 *Today's Total:* ₹${spentToday} / ₹${target}\n`;
  if (buffer >= 0) {
    text += `✅ *Pace:* Saved ₹${buffer} under target today!\n`;
  } else {
    text += `⚠️ *Pace:* Over target by ₹${Math.abs(buffer)}\n`;
  }
  text += `📅 *Salary Countdown:* ${remainingDays} days left\n`;
  text += `🛡️ *Safe Daily Spend:* ₹${safeDaily} / day\n`;
  if (totalLiquid > 0) {
    text += `🏦 *Liquid Bank Reserves:* ₹${Math.round(totalLiquid)}\n`;
  }
  text += `\n_Logged with FinTracker_ 🚀`;

  safeShareText('FinTracker Daily Summary', text);
}

/**
 * 1-Click JSON Snapshot & Full Data Backup
 */
export function downloadJsonBackup(data: {
  user?: any;
  expenses?: any[];
  categories?: any[];
  bankAccounts?: any[];
  loans?: any[];
  repayments?: any[];
}) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPayload = {
    exportedAt: new Date().toISOString(),
    version: '2.0',
    app: 'FinTracker Personal Expense & Debt Manager',
    ...data
  };

  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(backupPayload, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', dataStr);
  downloadAnchor.setAttribute('download', `FinTracker_Backup_${timestamp}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}
