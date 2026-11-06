// ============================================================================
// HIGH-END RESPONSIVE HTML EMAIL TEMPLATES FOR FINTRACKER
// Minimal, Elegant, Mobile-First Financial Notifications
// ============================================================================

import {
  User,
  TargetMetrics,
  Expense,
  Loan,
  LoanRepayment,
  formatINR,
  formatDateIndian
} from '@expense-tracker/shared';

const APP_URL = process.env.APP_URL || 'https://personal-expense-tracker-beryl.vercel.app';

// Common Base Wrapper for Email Layout
function wrapEmail(title: string, preheader: string, contentHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: #0b0f19;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #f1f5f9;
      -webkit-font-smoothing: antialiased;
    }
    table { border-collapse: collapse; }
    a { color: #30d158; text-decoration: none; font-weight: 600; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
  </style>
</head>
<body style="margin: 0; padding: 24px 12px; background-color: #0b0f19;">
  <!-- Preheader -->
  <span style="display:none;font-size:0px;line-height:0px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;">
    ${preheader}
  </span>

  <table width="100%" border="0" cellspacing="0" cellpadding="0" align="center" style="max-width: 580px; margin: 0 auto;">
    <!-- Brand Header -->
    <tr>
      <td style="padding-bottom: 20px; text-align: center;">
        <table border="0" cellspacing="0" cellpadding="0" align="center">
          <tr>
            <td style="width: 36px; height: 36px; background: linear-gradient(135deg, #30d158 0%, #249d42 100%); border-radius: 12px; text-align: center; vertical-align: middle; color: #ffffff; font-weight: 800; font-size: 18px;">
              ₹
            </td>
            <td style="padding-left: 10px; font-size: 20px; font-weight: 800; color: #ffffff; letter-spacing: -0.02em;">
              FinTracker
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Main Container Card -->
    <tr>
      <td style="background-color: #131b2e; border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 20px; padding: 28px 24px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
        ${contentHtml}
      </td>
    </tr>

    <!-- Footer -->
    <tr>
      <td style="padding-top: 24px; text-align: center; font-size: 11px; color: #64748b; line-height: 1.6;">
        You received this email because you configured automated alerts in your FinTracker profile.<br>
        <a href="${APP_URL}" style="color: #30d158;">Manage Notification Settings</a> • <a href="${APP_URL}" style="color: #64748b;">View Dashboard</a>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * 1. DAILY DIGEST & TARGET VIBE EMAIL TEMPLATE
 */
export function generateDailyDigestTemplate(
  user: User,
  metrics: TargetMetrics,
  todayExpenses: Expense[] = []
): { subject: string; html: string } {
  const isUnder = metrics.spentToday <= metrics.dailyTarget;
  const vibeBadgeBg = isUnder ? '#10b981' : '#ef4444';
  const vibeBadgeText = isUnder ? '🎯 UNDER BUDGET' : '🛑 OVER BUDGET';

  const subject = `📊 Daily Financial Digest: ${isUnder ? "You're Under Target!" : 'Over Target Warning'} (${formatINR(metrics.spentToday)} spent)`;

  const contentHtml = `
    <!-- Top Vibe Pill -->
    <table width="100%" border="0" cellspacing="0" cellpadding="0" style="margin-bottom: 20px;">
      <tr>
        <td>
          <span style="background-color: ${vibeBadgeBg}; color: #ffffff; font-size: 11px; font-weight: 800; letter-spacing: 0.05em; padding: 4px 10px; border-radius: 20px; text-transform: uppercase;">
            ${vibeBadgeText}
          </span>
          <h2 style="margin: 12px 0 6px 0; color: #ffffff; font-size: 22px; font-weight: 800; letter-spacing: -0.02em;">
            ${metrics.vibe?.title || 'Daily Financial Check-in'}
          </h2>
          <p style="margin: 0; color: #94a3b8; font-size: 14px; line-height: 1.5;">
            ${metrics.vibe?.subtitle || "Here is your spending and allowance breakdown for today."}
          </p>
        </td>
      </tr>
    </table>

    <!-- Core Spending Breakdown Matrix -->
    <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #0b0f19; border: 1px solid rgba(255,255,255,0.06); border-radius: 14px; padding: 16px; margin-bottom: 20px;">
      <tr>
        <td width="33%" style="text-align: center; border-right: 1px solid rgba(255,255,255,0.08);">
          <span style="font-size: 10px; color: #94a3b8; text-transform: uppercase; font-weight: 700; display: block; margin-bottom: 4px;">Spent Today</span>
          <span class="mono" style="font-size: 18px; font-weight: 800; color: #f1f5f9;">${formatINR(metrics.spentToday)}</span>
        </td>
        <td width="33%" style="text-align: center; border-right: 1px solid rgba(255,255,255,0.08);">
          <span style="font-size: 10px; color: #94a3b8; text-transform: uppercase; font-weight: 700; display: block; margin-bottom: 4px;">Today's Target</span>
          <span class="mono" style="font-size: 18px; font-weight: 800; color: #38bdf8;">${formatINR(metrics.dailyTarget)}</span>
        </td>
        <td width="33%" style="text-align: center;">
          <span style="font-size: 10px; color: #94a3b8; text-transform: uppercase; font-weight: 700; display: block; margin-bottom: 4px;">Remaining</span>
          <span class="mono" style="font-size: 18px; font-weight: 800; color: ${metrics.remainingToday >= 0 ? '#30d158' : '#ef4444'};">
            ${metrics.remainingToday >= 0 ? formatINR(metrics.remainingToday) : `-${formatINR(Math.abs(metrics.remainingToday))}`}
          </span>
        </td>
      </tr>
    </table>

    <!-- Salary Cycle Tracker -->
    <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: rgba(48, 209, 88, 0.05); border: 1px solid rgba(48, 209, 88, 0.2); border-radius: 12px; padding: 12px; margin-bottom: 20px;">
      <tr>
        <td style="font-size: 12px; color: #e2e8f0;">
          <strong>🗓️ Salary Cycle:</strong> Day ${metrics.salaryDay} of month • 
          <span style="color: #30d158; font-weight: 700;">${metrics.salaryCycle?.remainingDaysToSalary || 25} days</span> until your next salary.
        </td>
      </tr>
    </table>

    ${todayExpenses.length > 0 ? `
      <!-- Transactions Table -->
      <table width="100%" border="0" cellspacing="0" cellpadding="0" style="margin-bottom: 20px;">
        <tr>
          <td colspan="3" style="font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; padding-bottom: 8px;">
            Transactions Logged Today (${todayExpenses.length})
          </td>
        </tr>
        ${todayExpenses.map(e => `
          <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
            <td style="padding: 8px 0; font-size: 13px; color: #f1f5f9;">
              ${e.categoryIcon || '📦'} ${e.categoryName || 'Expense'}
              <div style="font-size: 11px; color: #64748b;">${e.description || e.paymentMethodName || 'UPI'}</div>
            </td>
            <td class="mono" style="padding: 8px 0; font-size: 14px; font-weight: 700; color: #f1f5f9; text-align: right;">
              ${formatINR(e.amount)}
            </td>
          </tr>
        `).join('')}
      </table>
    ` : ''}

    <!-- Call to Action Button -->
    <table width="100%" border="0" cellspacing="0" cellpadding="0" style="margin-top: 10px;">
      <tr>
        <td align="center">
          <a href="${APP_URL}" style="display: inline-block; background: linear-gradient(135deg, #30d158 0%, #249d42 100%); color: #ffffff; padding: 12px 28px; border-radius: 12px; font-weight: 700; font-size: 14px; box-shadow: 0 4px 14px rgba(48,209,88,0.4);">
            Open FinTracker Dashboard ➔
          </a>
        </td>
      </tr>
    </table>
  `;

  return {
    subject,
    html: wrapEmail('FinTracker Daily Digest', `Spent today: ${formatINR(metrics.spentToday)} of ${formatINR(metrics.dailyTarget)} allowance.`, contentHtml)
  };
}

/**
 * 2. BUDGET BREACH / OVERSPENDING ALERT TEMPLATE
 */
export function generateBudgetBreachTemplate(
  user: User,
  metrics: TargetMetrics,
  latestExpense?: Expense
): { subject: string; html: string } {
  const overAmount = Math.abs(metrics.remainingToday);
  const subject = `🚨 Target Blown! Daily limit exceeded by ${formatINR(overAmount)}`;

  const contentHtml = `
    <!-- Crimson Alert Header -->
    <table width="100%" border="0" cellspacing="0" cellpadding="0" style="margin-bottom: 20px;">
      <tr>
        <td>
          <span style="background-color: #ef4444; color: #ffffff; font-size: 11px; font-weight: 800; letter-spacing: 0.05em; padding: 4px 10px; border-radius: 20px; text-transform: uppercase;">
            🚨 BUDGET BREACH ALERT
          </span>
          <h2 style="margin: 12px 0 6px 0; color: #f87171; font-size: 22px; font-weight: 800; letter-spacing: -0.02em;">
            Daily Spending Cap Exceeded!
          </h2>
          <p style="margin: 0; color: #cbd5e1; font-size: 14px; line-height: 1.5;">
            You have crossed today's safe allowance by <strong style="color: #ef4444;">${formatINR(overAmount)}</strong>.
          </p>
        </td>
      </tr>
    </table>

    <!-- Numbers Matrix -->
    <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #0b0f19; border: 1px solid rgba(239, 68, 68, 0.3); border-radius: 14px; padding: 16px; margin-bottom: 20px;">
      <tr>
        <td width="50%" style="text-align: center; border-right: 1px solid rgba(255,255,255,0.08);">
          <span style="font-size: 10px; color: #94a3b8; text-transform: uppercase; font-weight: 700; display: block; margin-bottom: 4px;">Today's Target Cap</span>
          <span class="mono" style="font-size: 20px; font-weight: 800; color: #38bdf8;">${formatINR(metrics.dailyTarget)}</span>
        </td>
        <td width="50%" style="text-align: center;">
          <span style="font-size: 10px; color: #94a3b8; text-transform: uppercase; font-weight: 700; display: block; margin-bottom: 4px;">Total Spent Today</span>
          <span class="mono" style="font-size: 20px; font-weight: 800; color: #ef4444;">${formatINR(metrics.spentToday)}</span>
        </td>
      </tr>
    </table>

    ${latestExpense ? `
      <!-- Triggering Expense Card -->
      <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 12px; margin-bottom: 20px;">
        <tr>
          <td style="font-size: 12px; color: #94a3b8;">
            Expense that triggered the breach:<br>
            <strong style="color: #ffffff; font-size: 14px;">${latestExpense.categoryIcon || '💳'} ${latestExpense.categoryName}</strong> 
            ${latestExpense.description ? `• ${latestExpense.description}` : ''}
          </td>
          <td class="mono" style="text-align: right; font-size: 16px; font-weight: 800; color: #ef4444;">
            ${formatINR(latestExpense.amount)}
          </td>
        </tr>
      </table>
    ` : ''}

    <!-- Dynamic Warning Reality-Check -->
    <div style="background-color: rgba(239, 68, 68, 0.08); border-left: 4px solid #ef4444; border-radius: 0 8px 8px 0; padding: 14px; margin-bottom: 24px; font-size: 13px; color: #f1f5f9; line-height: 1.5;">
      <strong>⚠️ Reality Check:</strong> Tomorrow's daily limit has been squeezed down to compensate for today's overflow. Remember your active debt balance of <strong class="mono" style="color: #f87171;">${formatINR(metrics.totalDebtOutstanding)}</strong>—reign it in before month-end!
    </div>

    <!-- CTA Button -->
    <table width="100%" border="0" cellspacing="0" cellpadding="0">
      <tr>
        <td align="center">
          <a href="${APP_URL}" style="display: inline-block; background-color: #ef4444; color: #ffffff; padding: 12px 28px; border-radius: 12px; font-weight: 700; font-size: 14px; box-shadow: 0 4px 14px rgba(239,68,68,0.4);">
            Review & Adjust Budget ➔
          </a>
        </td>
      </tr>
    </table>
  `;

  return {
    subject,
    html: wrapEmail('Budget Breach Alert', `Target exceeded by ${formatINR(overAmount)}. Total spent: ${formatINR(metrics.spentToday)}.`, contentHtml)
  };
}

/**
 * 3. UPCOMING EMI / LOAN DUE DATE REMINDER TEMPLATE
 */
export function generateEmiReminderTemplate(
  user: User,
  loan: Loan,
  daysBefore: number = 2
): { subject: string; html: string } {
  const isToday = daysBefore === 0;
  const subject = isToday
    ? `⚠️ Reminder: ${loan.loanName} EMI of ${formatINR(loan.monthlyEMI)} is due TODAY!`
    : `📅 Upcoming EMI: ${loan.loanName} (${formatINR(loan.monthlyEMI)}) due in ${daysBefore} days`;

  const contentHtml = `
    <!-- Header -->
    <table width="100%" border="0" cellspacing="0" cellpadding="0" style="margin-bottom: 20px;">
      <tr>
        <td>
          <span style="background-color: #f59e0b; color: #ffffff; font-size: 11px; font-weight: 800; letter-spacing: 0.05em; padding: 4px 10px; border-radius: 20px; text-transform: uppercase;">
            📅 EMI AUTO-DEBIT REMINDER
          </span>
          <h2 style="margin: 12px 0 6px 0; color: #ffffff; font-size: 22px; font-weight: 800; letter-spacing: -0.02em;">
            ${loan.loanName} EMI Due Soon
          </h2>
          <p style="margin: 0; color: #cbd5e1; font-size: 14px; line-height: 1.5;">
            Scheduled installment of <strong style="color: #fbbf24;">${formatINR(loan.monthlyEMI)}</strong> will debit on the <strong>${loan.emiDayOfMonth || 5}th</strong> of this month.
          </p>
        </td>
      </tr>
    </table>

    <!-- Loan Details Matrix -->
    <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #0b0f19; border: 1px solid rgba(255,255,255,0.08); border-radius: 14px; padding: 16px; margin-bottom: 20px;">
      <tr>
        <td style="padding: 6px 0; font-size: 12px; color: #94a3b8;">Facility:</td>
        <td style="padding: 6px 0; font-size: 13px; font-weight: 700; color: #f1f5f9; text-align: right;">${loan.loanName}</td>
      </tr>
      <tr>
        <td style="padding: 6px 0; font-size: 12px; color: #94a3b8;">Monthly Installment:</td>
        <td class="mono" style="padding: 6px 0; font-size: 15px; font-weight: 800; color: #fbbf24; text-align: right;">${formatINR(loan.monthlyEMI)}</td>
      </tr>
      <tr>
        <td style="padding: 6px 0; font-size: 12px; color: #94a3b8;">Current Outstanding:</td>
        <td class="mono" style="padding: 6px 0; font-size: 13px; font-weight: 700; color: #f87171; text-align: right;">${formatINR(loan.currentOutstanding)}</td>
      </tr>
      <tr>
        <td style="padding: 6px 0; font-size: 12px; color: #94a3b8;">Debit Date:</td>
        <td style="padding: 6px 0; font-size: 13px; font-weight: 700; color: #38bdf8; text-align: right;">Day ${loan.emiDayOfMonth || 5} of month</td>
      </tr>
    </table>

    <div style="background-color: rgba(245, 158, 11, 0.08); border-left: 4px solid #f59e0b; border-radius: 0 8px 8px 0; padding: 12px; margin-bottom: 20px; font-size: 12px; color: #e2e8f0; line-height: 1.5;">
      💡 <strong>Pro Tip:</strong> Ensure your bank balance is maintained before the debit date to avoid ECS bounce penalties and maintain your credit score.
    </div>

    <!-- CTA -->
    <table width="100%" border="0" cellspacing="0" cellpadding="0">
      <tr>
        <td align="center">
          <a href="${APP_URL}" style="display: inline-block; background-color: #f59e0b; color: #ffffff; padding: 12px 28px; border-radius: 12px; font-weight: 700; font-size: 14px;">
            Log or Check EMI in FinTracker ➔
          </a>
        </td>
      </tr>
    </table>
  `;

  return {
    subject,
    html: wrapEmail('EMI Due Reminder', `${loan.loanName} EMI of ${formatINR(loan.monthlyEMI)} due soon.`, contentHtml)
  };
}

/**
 * 4. PAYMENT RECEIVED ACKNOWLEDGEMENT RECEIPT TEMPLATE
 */
export function generatePaymentAcknowledgementTemplate(
  user: User,
  loan: Loan,
  repayment: LoanRepayment | any
): { subject: string; html: string } {
  const receiptNumber = repayment.receiptNumber || `ACK-${new Date().getFullYear()}-001`;
  const subject = `🧾 Payment Acknowledged: ${formatINR(repayment.totalPaid)} received for ${loan.borrowerName || loan.loanName} (#${receiptNumber})`;

  const contentHtml = `
    <!-- Header -->
    <table width="100%" border="0" cellspacing="0" cellpadding="0" style="margin-bottom: 20px;">
      <tr>
        <td style="text-align: center;">
          <div style="display: inline-block; width: 44px; height: 44px; background: rgba(48, 209, 88, 0.15); border: 1px solid #30d158; border-radius: 50%; line-height: 44px; text-align: center; color: #30d158; font-size: 22px; margin-bottom: 12px;">
            ✓
          </div>
          <span style="background-color: #10b981; color: #ffffff; font-size: 10px; font-weight: 800; letter-spacing: 0.05em; padding: 3px 8px; border-radius: 20px; text-transform: uppercase; display: inline-block; margin-bottom: 8px;">
            OFFICIAL PAYMENT RECEIPT
          </span>
          <h2 style="margin: 0 0 6px 0; color: #ffffff; font-size: 22px; font-weight: 800;">
            Repayment Acknowledged
          </h2>
          <span class="mono" style="font-size: 13px; color: #30d158; font-weight: 700;">
            Receipt No: ${receiptNumber}
          </span>
        </td>
      </tr>
    </table>

    <!-- Prominent Amount Card -->
    <div style="background-color: #0b0f19; border: 1px solid rgba(48, 209, 88, 0.3); border-radius: 14px; padding: 20px; text-align: center; margin-bottom: 20px;">
      <span style="font-size: 11px; color: #94a3b8; text-transform: uppercase; font-weight: 700; display: block; margin-bottom: 4px;">
        Amount Received & Verified
      </span>
      <span class="mono" style="font-size: 32px; font-weight: 800; color: #ffffff;">
        ${formatINR(repayment.totalPaid)}
      </span>
      <div style="font-size: 12px; color: #30d158; margin-top: 4px; font-weight: 600;">
        ✓ Credited & Applied to Principal Balance
      </div>
    </div>

    <!-- Receipt Details Table -->
    <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #0b0f19; border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 14px; margin-bottom: 20px; font-size: 13px;">
      <tr>
        <td style="padding: 6px 0; color: #94a3b8;">Borrower / Contact:</td>
        <td style="padding: 6px 0; font-weight: 700; color: #ffffff; text-align: right;">${loan.borrowerName || loan.loanName}</td>
      </tr>
      <tr>
        <td style="padding: 6px 0; color: #94a3b8;">Payment Date:</td>
        <td class="mono" style="padding: 6px 0; color: #ffffff; text-align: right;">${formatDateIndian(repayment.paymentDate)}</td>
      </tr>
      <tr>
        <td style="padding: 6px 0; color: #94a3b8;">Remaining Balance:</td>
        <td class="mono" style="padding: 6px 0; font-weight: 800; color: #fbbf24; text-align: right;">${formatINR(loan.currentOutstanding)}</td>
      </tr>
      ${repayment.notes ? `
        <tr>
          <td style="padding: 6px 0; color: #94a3b8;">Reference / Notes:</td>
          <td style="padding: 6px 0; color: #cbd5e1; text-align: right;">${repayment.notes}</td>
        </tr>
      ` : ''}
    </table>

    <p style="font-size: 12px; color: #64748b; text-align: center; margin: 0 0 20px 0;">
      This email serves as official electronic confirmation that the above repayment amount has been received and accounted for.
    </p>

    <!-- CTA -->
    <table width="100%" border="0" cellspacing="0" cellpadding="0">
      <tr>
        <td align="center">
          <a href="${APP_URL}" style="display: inline-block; background: linear-gradient(135deg, #30d158 0%, #249d42 100%); color: #ffffff; padding: 12px 28px; border-radius: 12px; font-weight: 700; font-size: 14px;">
            View Loan Ledger in FinTracker ➔
          </a>
        </td>
      </tr>
    </table>
  `;

  return {
    subject,
    html: wrapEmail('Payment Acknowledged Receipt', `${formatINR(repayment.totalPaid)} received for ${loan.borrowerName || loan.loanName}.`, contentHtml)
  };
}
