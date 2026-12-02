// ============================================================================
// EMAIL NOTIFICATION DISPATCHER & CONFIGURATION SERVICE
// Resilient Email Architecture: SMTP Delivery + Instant Fallback Simulation
// ============================================================================

import nodemailer from 'nodemailer';
import {
  EmailNotificationConfig,
  EmailLogEntry,
  EmailTriggerType,
  calculateTargetEngine,
  User,
  TargetMetrics,
  Loan,
  Expense,
  formatINR
} from '@expense-tracker/shared';
import { fallbackStore, isDbActive, getPool, sql } from '../config/db';
import {
  generateDailyDigestTemplate,
  generateBudgetBreachTemplate,
  generateEmiReminderTemplate,
  generatePaymentAcknowledgementTemplate
} from './emailTemplates';

// Default configuration for initial user setup
const DEFAULT_EMAIL_CONFIG: EmailNotificationConfig = {
  enabled: true,
  recipientEmail: 'hemanthhemu2707@gmail.com',
  dailyDigestEnabled: true,
  dailyDigestTime: '21:00',
  budgetBreachAlert: true,
  emiReminders: true,
  emiDaysBefore: 2,
  lentDueReminders: true,
  paymentAcknowledgements: true,
  senderName: 'FinTracker Alerts'
};

let emailTablesEnsured = false;
async function ensureEmailTables(pool: any) {
  if (emailTablesEnsured || !pool) return;
  try {
    await pool.request().query(`
      CREATE TABLE IF NOT EXISTS email_notification_configs (
          id SERIAL PRIMARY KEY,
          user_id INT NOT NULL UNIQUE,
          enabled BOOLEAN NOT NULL DEFAULT TRUE,
          recipient_email VARCHAR(150) NOT NULL,
          daily_digest_enabled BOOLEAN NOT NULL DEFAULT TRUE,
          daily_digest_time VARCHAR(10) NOT NULL DEFAULT '21:00',
          budget_breach_alert BOOLEAN NOT NULL DEFAULT TRUE,
          emi_reminders BOOLEAN NOT NULL DEFAULT TRUE,
          emi_days_before INT NOT NULL DEFAULT 2,
          lent_due_reminders BOOLEAN NOT NULL DEFAULT TRUE,
          payment_acknowledgements BOOLEAN NOT NULL DEFAULT TRUE,
          smtp_host VARCHAR(150) NULL,
          smtp_port INT NULL DEFAULT 587,
          smtp_user VARCHAR(150) NULL,
          smtp_password VARCHAR(255) NULL,
          sender_name VARCHAR(100) NULL DEFAULT 'FinTracker Alerts',
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS email_notification_logs (
          id VARCHAR(60) PRIMARY KEY,
          user_id INT NOT NULL,
          trigger_type VARCHAR(50) NOT NULL,
          recipient VARCHAR(150) NOT NULL,
          subject VARCHAR(255) NOT NULL,
          sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          status VARCHAR(20) NOT NULL,
          preview_html TEXT NULL,
          error_message TEXT NULL
      );
    `);
    emailTablesEnsured = true;
  } catch (err: any) {
    console.warn('Notice ensuring email tables:', err.message);
  }
}

/**
 * Retrieve user's email configuration
 */
export async function getUserEmailConfig(userId: number = 1): Promise<EmailNotificationConfig> {
  let accountEmail = '';
  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        await ensureEmailTables(pool);
        try {
          const uRes = await pool.request()
            .input('UserId', sql.Int, userId)
            .query(`
              SELECT TOP 1 Email FROM UserSettings WHERE UserId = @UserId
              UNION ALL
              SELECT TOP 1 Email FROM Users
            `);
          if (uRes.recordset.length > 0 && uRes.recordset[0].Email) {
            accountEmail = uRes.recordset[0].Email.trim();
          }
        } catch (e) {
          // ignore error fetching account email
        }

        const result = await pool.request()
          .input('UserId', sql.Int, userId)
          .query(`
            SELECT TOP 1 
              Enabled AS enabled,
              RecipientEmail AS recipientEmail,
              DailyDigestEnabled AS dailyDigestEnabled,
              DailyDigestTime AS dailyDigestTime,
              BudgetBreachAlert AS budgetBreachAlert,
              EmiReminders AS emiReminders,
              EmiDaysBefore AS emiDaysBefore,
              LentDueReminders AS lentDueReminders,
              PaymentAcknowledgements AS paymentAcknowledgements,
              SmtpHost AS smtpHost,
              SmtpPort AS smtpPort,
              SmtpUser AS smtpUser,
              SmtpPassword AS smtpPassword,
              SenderName AS senderName
            FROM EmailNotificationConfigs
            WHERE UserId = @UserId
          `);
        if (result.recordset.length > 0) {
          const row = result.recordset[0];
          let recipientEmail = (row.recipientEmail || '').trim();
          if (!recipientEmail || recipientEmail.includes('.local')) {
            recipientEmail = accountEmail || 'hemanthhemu2707@gmail.com';
          }
          return {
            ...DEFAULT_EMAIL_CONFIG,
            ...row,
            recipientEmail
          };
        }
      }
    } catch (err: any) {
      console.warn('Error fetching email config from DB, using fallback store:', err.message);
    }
  }

  // Fallback store
  if (!fallbackStore.emailConfigs) {
    fallbackStore.emailConfigs = {};
  }
  const fbUser = fallbackStore.users.find(u => u.id === userId);
  const resolvedEmail = accountEmail || fbUser?.email || 'hemanthhemu2707@gmail.com';

  if (!fallbackStore.emailConfigs[userId]) {
    fallbackStore.emailConfigs[userId] = {
      ...DEFAULT_EMAIL_CONFIG,
      recipientEmail: resolvedEmail
    };
  } else if (!fallbackStore.emailConfigs[userId].recipientEmail || fallbackStore.emailConfigs[userId].recipientEmail.includes('.local')) {
    fallbackStore.emailConfigs[userId].recipientEmail = resolvedEmail;
  }
  return fallbackStore.emailConfigs[userId];
}

/**
 * Save user's email configuration
 */
export async function saveUserEmailConfig(
  userId: number = 1,
  config: Partial<EmailNotificationConfig>
): Promise<EmailNotificationConfig> {
  const current = await getUserEmailConfig(userId);
  const emailToSave = (config.recipientEmail !== undefined ? config.recipientEmail : current.recipientEmail || '').trim();
  if (!emailToSave) {
    throw new Error('Email address is mandatory');
  }
  const updated: EmailNotificationConfig = {
    ...current,
    ...config,
    recipientEmail: emailToSave
  };

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        await ensureEmailTables(pool);
        await pool.request()
          .input('UserId', sql.Int, userId)
          .input('Enabled', sql.Bit, updated.enabled ? 1 : 0)
          .input('RecipientEmail', sql.NVarChar(150), updated.recipientEmail)
          .input('DailyDigestEnabled', sql.Bit, updated.dailyDigestEnabled ? 1 : 0)
          .input('DailyDigestTime', sql.NVarChar(10), updated.dailyDigestTime)
          .input('BudgetBreachAlert', sql.Bit, updated.budgetBreachAlert ? 1 : 0)
          .input('EmiReminders', sql.Bit, updated.emiReminders ? 1 : 0)
          .input('EmiDaysBefore', sql.Int, updated.emiDaysBefore)
          .input('LentDueReminders', sql.Bit, updated.lentDueReminders ? 1 : 0)
          .input('PaymentAcknowledgements', sql.Bit, updated.paymentAcknowledgements ? 1 : 0)
          .input('SmtpHost', sql.NVarChar(150), updated.smtpHost || null)
          .input('SmtpPort', sql.Int, updated.smtpPort || null)
          .input('SmtpUser', sql.NVarChar(150), updated.smtpUser || null)
          .input('SmtpPassword', sql.NVarChar(255), updated.smtpPassword || null)
          .input('SenderName', sql.NVarChar(100), updated.senderName || 'FinTracker Alerts')
          .query(`
            IF EXISTS (SELECT 1 FROM EmailNotificationConfigs WHERE UserId = @UserId)
            BEGIN
              UPDATE EmailNotificationConfigs
              SET 
                Enabled = @Enabled,
                RecipientEmail = @RecipientEmail,
                DailyDigestEnabled = @DailyDigestEnabled,
                DailyDigestTime = @DailyDigestTime,
                BudgetBreachAlert = @BudgetBreachAlert,
                EmiReminders = @EmiReminders,
                EmiDaysBefore = @EmiDaysBefore,
                LentDueReminders = @LentDueReminders,
                PaymentAcknowledgements = @PaymentAcknowledgements,
                SmtpHost = @SmtpHost,
                SmtpPort = @SmtpPort,
                SmtpUser = @SmtpUser,
                SmtpPassword = @SmtpPassword,
                SenderName = @SenderName,
                UpdatedAt = SYSUTCDATETIME()
              WHERE UserId = @UserId;
            END
            ELSE
            BEGIN
              INSERT INTO EmailNotificationConfigs (
                UserId, Enabled, RecipientEmail, DailyDigestEnabled, DailyDigestTime,
                BudgetBreachAlert, EmiReminders, EmiDaysBefore, LentDueReminders,
                PaymentAcknowledgements, SmtpHost, SmtpPort, SmtpUser, SmtpPassword, SenderName
              ) VALUES (
                @UserId, @Enabled, @RecipientEmail, @DailyDigestEnabled, @DailyDigestTime,
                @BudgetBreachAlert, @EmiReminders, @EmiDaysBefore, @LentDueReminders,
                @PaymentAcknowledgements, @SmtpHost, @SmtpPort, @SmtpUser, @SmtpPassword, @SenderName
              );
            END
          `);
      }
    } catch (err: any) {
      console.warn('Error saving email config to DB:', err.message);
    }
  }

  // Update fallback store
  if (!fallbackStore.emailConfigs) {
    fallbackStore.emailConfigs = {};
  }
  fallbackStore.emailConfigs[userId] = updated;
  return updated;
}

/**
 * Dispatch an email: If SMTP credentials exist, attempt real sending.
 * Otherwise, perform simulated delivery and store the full HTML in the log.
 */
export async function sendEmail(
  userId: number = 1,
  triggerType: EmailTriggerType,
  recipient: string,
  subject: string,
  html: string
): Promise<EmailLogEntry> {
  const config = await getUserEmailConfig(userId);
  const logId = 'EML-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).substring(2, 6).toUpperCase();
  const sentAt = new Date().toISOString();

  let status: 'SENT' | 'SIMULATED' | 'FAILED' = 'SIMULATED';
  let errorMessage: string | undefined;

  // Check if SMTP is configured
  const host = config.smtpHost || process.env.SMTP_HOST;
  const user = config.smtpUser || process.env.SMTP_USER;
  const pass = config.smtpPassword || process.env.SMTP_PASS;
  const port = Number(config.smtpPort || process.env.SMTP_PORT || 587);

  if (host && user && pass) {
    try {
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass }
      });

      await transporter.sendMail({
        from: `"${config.senderName || 'FinTracker'}" <${user}>`,
        to: recipient,
        subject,
        html
      });
      status = 'SENT';
      console.log(`✉️ Real email dispatched to ${recipient}: ${subject}`);
    } catch (err: any) {
      console.warn(`⚠️ SMTP dispatch error to ${recipient}: ${err.message}. Saving as simulated delivery.`);
      status = 'SIMULATED';
      errorMessage = `SMTP attempt failed (${err.message}). Captured in instant simulated delivery mode.`;
    }
  } else {
    // Simulated delivery mode
    status = 'SIMULATED';
    errorMessage = 'Delivered in instant simulation mode (Configure SMTP in settings for real inbox delivery).';
    console.log(`📧 Simulated email logged for ${recipient}: ${subject}`);
  }

  const logEntry: EmailLogEntry = {
    id: logId,
    userId,
    triggerType,
    recipient,
    subject,
    sentAt,
    status,
    previewHtml: html,
    errorMessage
  };

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        await ensureEmailTables(pool);
        await pool.request()
          .input('Id', sql.NVarChar(60), logId)
          .input('UserId', sql.Int, userId)
          .input('TriggerType', sql.NVarChar(50), triggerType)
          .input('Recipient', sql.NVarChar(150), recipient)
          .input('Subject', sql.NVarChar(255), subject)
          .input('Status', sql.NVarChar(20), status)
          .input('PreviewHtml', sql.NVarChar(sql.MAX), html)
          .input('ErrorMessage', sql.NVarChar(sql.MAX), errorMessage || null)
          .query(`
            INSERT INTO EmailNotificationLogs (
              Id, UserId, TriggerType, Recipient, Subject, SentAt, Status, PreviewHtml, ErrorMessage
            ) VALUES (
              @Id, @UserId, @TriggerType, @Recipient, @Subject, SYSUTCDATETIME(), @Status, @PreviewHtml, @ErrorMessage
            );
          `);
      }
    } catch (e: any) {
      console.warn('Notice saving email log to DB:', e.message);
    }
  }

  if (!fallbackStore.emailLogs) {
    fallbackStore.emailLogs = [];
  }
  fallbackStore.emailLogs.unshift(logEntry);
  if (fallbackStore.emailLogs.length > 50) {
    fallbackStore.emailLogs.pop();
  }

  return logEntry;
}

/**
 * Helper to compute current target metrics for a given user
 */
export async function getUserMetrics(userId: number = 1): Promise<{
  user: User;
  metrics: TargetMetrics;
  loans: Loan[];
  expenses: Expense[];
}> {
  const userRecord = fallbackStore.users.find(u => u.id === userId) || {
    id: userId,
    email: 'user@expensetracker.local',
    monthlyIncome: 0,
    salaryDay: 1,
    dailyBudgetMode: 'dynamic' as const,
    customDailyTarget: 0,
    targetSavings: 0,
    createdAt: new Date().toISOString()
  };
  const user: User = {
    id: userRecord.id,
    email: userRecord.email,
    monthlyIncome: userRecord.monthlyIncome,
    salaryDay: userRecord.salaryDay || 1,
    dailyBudgetMode: userRecord.dailyBudgetMode || 'dynamic',
    customDailyTarget: userRecord.customDailyTarget || 0,
    targetSavings: userRecord.targetSavings || 0,
    createdAt: userRecord.createdAt
  };

  const expenses = fallbackStore.expenses
    .filter(e => e.userId === userId && e.isActive)
    .map(e => ({
      ...e,
      categoryName: fallbackStore.categories.find(c => c.id === e.categoryId)?.name || 'Other',
      categoryIcon: fallbackStore.categories.find(c => c.id === e.categoryId)?.icon || '💳',
      paymentMethodName: fallbackStore.paymentMethods.find(p => p.id === e.paymentMethodId)?.name || 'UPI'
    }));

  const loans = fallbackStore.loans.filter(l => l.userId === userId && l.isActive);

  const metrics = calculateTargetEngine(
    user.monthlyIncome,
    loans,
    expenses,
    user.targetSavings || 0,
    new Date(),
    user.salaryDay || 1,
    user.dailyBudgetMode || 'dynamic',
    user.customDailyTarget || 0
  );

  return { user, metrics, loans, expenses };
}

/**
 * 1. Trigger Daily Digest Email
 */
export async function triggerDailyDigest(userId: number = 1, targetEmail?: string): Promise<EmailLogEntry | null> {
  const config = await getUserEmailConfig(userId);
  if (!config.enabled && !targetEmail) return null;
  if (!config.dailyDigestEnabled && !targetEmail) return null;

  const { user, metrics, expenses } = await getUserMetrics(userId);
  const recipient = targetEmail || config.recipientEmail || user.email;

  const todayStr = new Date().toISOString().split('T')[0];
  const todayExpenses = expenses.filter(e => e.expenseDate === todayStr);

  const { subject, html } = generateDailyDigestTemplate(user, metrics, todayExpenses);
  return await sendEmail(userId, 'DAILY_DIGEST', recipient, subject, html);
}

/**
 * 2. Trigger Budget Breach Alert
 */
export async function triggerBudgetBreachAlert(
  userId: number = 1,
  latestExpense?: Expense,
  targetEmail?: string
): Promise<EmailLogEntry | null> {
  const config = await getUserEmailConfig(userId);
  if (!config.enabled && !targetEmail) return null;
  if (!config.budgetBreachAlert && !targetEmail) return null;

  const { user, metrics } = await getUserMetrics(userId);

  // Check if breached
  if (metrics.spentToday <= metrics.dailyTarget && !targetEmail) {
    return null; // No breach, skip unless explicitly triggered as test
  }

  const recipient = targetEmail || config.recipientEmail || user.email;
  const { subject, html } = generateBudgetBreachTemplate(user, metrics, latestExpense);
  return await sendEmail(userId, 'BUDGET_BREACH', recipient, subject, html);
}

/**
 * 3. Trigger EMI Due Date Reminder
 */
export async function triggerEmiReminder(
  userId: number = 1,
  loanId?: number,
  daysBefore: number = 2,
  targetEmail?: string
): Promise<EmailLogEntry | null> {
  const config = await getUserEmailConfig(userId);
  if (!config.enabled && !targetEmail) return null;
  if (!config.emiReminders && !targetEmail) return null;

  const { user, loans } = await getUserMetrics(userId);
  const selectedLoan = loanId
    ? loans.find(l => l.id === loanId)
    : loans.find(l => l.monthlyEMI > 0) || loans[0];

  if (!selectedLoan) return null;

  const recipient = targetEmail || config.recipientEmail || user.email;
  const { subject, html } = generateEmiReminderTemplate(user, selectedLoan, daysBefore);
  return await sendEmail(userId, 'EMI_REMINDER', recipient, subject, html);
}

/**
 * 4. Trigger Payment Received Acknowledgement
 */
export async function triggerPaymentAcknowledgement(
  userId: number = 1,
  loanId: number,
  repayment: any,
  targetEmail?: string
): Promise<EmailLogEntry | null> {
  const config = await getUserEmailConfig(userId);
  if (!config.enabled && !targetEmail) return null;
  if (!config.paymentAcknowledgements && !targetEmail) return null;

  const { user, loans } = await getUserMetrics(userId);
  const selectedLoan = loans.find(l => l.id === loanId) || {
    id: loanId,
    userId,
    loanName: 'Informal Loan',
    loanType: 'Personal Lending (Given)',
    originalPrincipal: repayment.totalPaid * 2,
    interestRateAnnual: 0,
    tenureMonths: 12,
    currentOutstanding: 20000,
    monthlyEMI: repayment.totalPaid,
    startDate: '2026-01-01',
    isActive: true,
    borrowerName: 'Repayer'
  } as Loan;

  const recipient = targetEmail || config.recipientEmail || user.email;
  const { subject, html } = generatePaymentAcknowledgementTemplate(user, selectedLoan, repayment);
  return await sendEmail(userId, 'PAYMENT_ACKNOWLEDGEMENT', recipient, subject, html);
}

/**
 * 5. Trigger Test Email for any chosen trigger type
 */
export async function triggerTestEmail(
  userId: number = 1,
  triggerType: EmailTriggerType,
  targetEmail?: string
): Promise<EmailLogEntry> {
  const { user, metrics, loans, expenses } = await getUserMetrics(userId);
  const config = await getUserEmailConfig(userId);
  let recipient = (targetEmail || config.recipientEmail || user.email || '').trim();
  if (!recipient || recipient.includes('.local')) {
    const fallbackUserEmail = fallbackStore.users.find(u => u.id === userId)?.email;
    recipient = fallbackUserEmail || 'hemanthhemu2707@gmail.com';
  }
  if (!recipient) {
    throw new Error('Email address is mandatory to send test email');
  }

  let template: { subject: string; html: string };

  switch (triggerType) {
    case 'DAILY_DIGEST': {
      const todayStr = new Date().toISOString().split('T')[0];
      const todayExpenses = expenses.filter(e => e.expenseDate === todayStr);
      template = generateDailyDigestTemplate(user, metrics, todayExpenses);
      break;
    }
    case 'BUDGET_BREACH': {
      const breachMetrics = {
        ...metrics,
        spentToday: metrics.dailyTarget + 450,
        remainingToday: -450,
        dailyBurnRatio: 1.35
      };
      const sampleExpense: Expense = {
        id: 9999,
        userId,
        amount: 450,
        categoryId: 1,
        paymentMethodId: 1,
        expenseDate: new Date().toISOString().split('T')[0],
        description: 'Swiggy Dinner Order',
        createdAt: new Date().toISOString(),
        isActive: true,
        categoryName: 'Food',
        categoryIcon: '🍔'
      };
      template = generateBudgetBreachTemplate(user, breachMetrics, sampleExpense);
      break;
    }
    case 'EMI_REMINDER': {
      const sampleLoan = loans.find(l => l.monthlyEMI > 0) || loans[0] || {
        id: 1,
        userId,
        loanName: 'HDFC Personal Loan',
        loanType: 'Bank Loan',
        originalPrincipal: 578000,
        interestRateAnnual: 13.07,
        tenureMonths: 60,
        currentOutstanding: 557145,
        monthlyEMI: 13172,
        emiDayOfMonth: 5,
        startDate: '2026-08-01',
        isActive: true
      };
      template = generateEmiReminderTemplate(user, sampleLoan, config.emiDaysBefore || 2);
      break;
    }
    case 'LENT_REPAYMENT_DUE': {
      const lentLoan = loans.find(l => l.direction === 'LENT') || {
        id: 99,
        userId,
        loanName: 'Personal Lending - Ramesh',
        borrowerName: 'Ramesh Kumar',
        loanType: 'Personal Lending (Given)',
        direction: 'LENT',
        originalPrincipal: 25000,
        interestRateAnnual: 0,
        tenureMonths: 3,
        currentOutstanding: 15000,
        monthlyEMI: 5000,
        startDate: '2026-09-01',
        dueDate: '2026-11-10',
        isActive: true
      };
      template = generateEmiReminderTemplate(user, lentLoan, 3);
      break;
    }
    case 'PAYMENT_ACKNOWLEDGEMENT':
    default: {
      const sampleLoan = loans[0] || {
        id: 1,
        userId,
        loanName: 'Personal Borrowing - Siddu',
        borrowerName: 'Siddu',
        loanType: 'Informal Borrowing',
        originalPrincipal: 50000,
        interestRateAnnual: 0,
        tenureMonths: 12,
        currentOutstanding: 45000,
        monthlyEMI: 5000,
        startDate: '2026-01-01',
        isActive: true
      };
      const sampleRepayment = {
        id: 101,
        loanId: sampleLoan.id,
        paymentDate: new Date().toISOString().split('T')[0],
        totalPaid: 5000,
        principalComponent: 5000,
        interestComponent: 0,
        repaymentType: 'Prepayment / Lump Sum',
        receiptNumber: `ACK-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        notes: 'GPay payment credited towards principal reduction.'
      };
      template = generatePaymentAcknowledgementTemplate(user, sampleLoan, sampleRepayment);
      break;
    }
  }

  return await sendEmail(userId, triggerType, recipient, template.subject, template.html);
}

/**
 * 6. Get Template Preview HTML without sending
 */
export async function getTemplatePreview(
  userId: number = 1,
  triggerType: EmailTriggerType
): Promise<{ subject: string; html: string }> {
  const { user, metrics, loans, expenses } = await getUserMetrics(userId);
  const config = await getUserEmailConfig(userId);

  switch (triggerType) {
    case 'DAILY_DIGEST': {
      const todayStr = new Date().toISOString().split('T')[0];
      const todayExpenses = expenses.filter(e => e.expenseDate === todayStr);
      return generateDailyDigestTemplate(user, metrics, todayExpenses);
    }
    case 'BUDGET_BREACH': {
      const breachMetrics = {
        ...metrics,
        spentToday: Math.max(metrics.dailyTarget + 450, 1850),
        remainingToday: -450,
        dailyBurnRatio: 1.35
      };
      const sampleExpense: Expense = {
        id: 9999,
        userId,
        amount: 450,
        categoryId: 1,
        paymentMethodId: 1,
        expenseDate: new Date().toISOString().split('T')[0],
        description: 'Swiggy Dinner Order',
        createdAt: new Date().toISOString(),
        isActive: true,
        categoryName: 'Food',
        categoryIcon: '🍔'
      };
      return generateBudgetBreachTemplate(user, breachMetrics, sampleExpense);
    }
    case 'EMI_REMINDER': {
      const sampleLoan = loans.find(l => l.monthlyEMI > 0) || loans[0];
      return generateEmiReminderTemplate(user, sampleLoan, config.emiDaysBefore || 2);
    }
    case 'LENT_REPAYMENT_DUE': {
      const lentLoan = loans.find(l => l.direction === 'LENT') || loans[0];
      return generateEmiReminderTemplate(user, lentLoan, 3);
    }
    case 'PAYMENT_ACKNOWLEDGEMENT':
    default: {
      const sampleLoan = loans[0];
      const sampleRepayment = {
        id: 101,
        loanId: sampleLoan ? sampleLoan.id : 1,
        paymentDate: new Date().toISOString().split('T')[0],
        totalPaid: 5000,
        principalComponent: 5000,
        interestComponent: 0,
        repaymentType: 'Prepayment / Lump Sum',
        receiptNumber: `ACK-${new Date().getFullYear()}-0428`,
        notes: 'UPI payment received and credited.'
      };
      return generatePaymentAcknowledgementTemplate(user, sampleLoan, sampleRepayment);
    }
  }
}

/**
 * 7. Retrieve Email Delivery Logs
 */
export async function getEmailLogs(userId: number = 1): Promise<EmailLogEntry[]> {
  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        await ensureEmailTables(pool);
        const res = await pool.request()
          .input('UserId', sql.Int, userId)
          .query(`
            SELECT TOP 50
              Id AS id,
              UserId AS userId,
              TriggerType AS triggerType,
              Recipient AS recipient,
              Subject AS subject,
              CONVERT(VARCHAR(33), SentAt, 126) AS sentAt,
              Status AS status,
              PreviewHtml AS previewHtml,
              ErrorMessage AS errorMessage
            FROM EmailNotificationLogs
            WHERE UserId = @UserId
            ORDER BY SentAt DESC
          `);
        if (res.recordset.length > 0) {
          return res.recordset;
        }
      }
    } catch (e: any) {
      console.warn('Notice fetching email logs from DB:', e.message);
    }
  }

  if (!fallbackStore.emailLogs) {
    fallbackStore.emailLogs = [];
  }
  return fallbackStore.emailLogs.filter(log => log.userId === userId);
}

/**
 * 8. Automated Background Checker for Scheduled Emails (Daily Digest & EMI Reminders)
 * Runs periodically to evaluate due daily digest and upcoming EMI alerts.
 */
export async function checkAndDispatchDueEmails(): Promise<{ checked: number; sent: number }> {
  let checked = 0;
  let sent = 0;

  try {
    const pool = getPool();
    if (!pool || !isDbActive()) return { checked: 0, sent: 0 };

    await ensureEmailTables(pool);

    // Get all users with email notifications enabled
    const configsRes = await pool.request().query(`
      SELECT 
        user_id,
        enabled,
        recipient_email,
        daily_digest_enabled,
        daily_digest_time,
        emi_reminders,
        emi_days_before
      FROM email_notification_configs
      WHERE enabled = true
    `);

    const configs = configsRes.recordset || [];
    checked = configs.length;

    // Current IST Time calculation
    const now = new Date();
    // e.g. "2026-11-30" in Asia/Kolkata
    const istDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);
    // e.g. "21:05" in Asia/Kolkata
    const istTimeStr = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(now);

    const [currentHour, currentMinute] = istTimeStr.split(':').map(Number);
    const currentTotalMinutes = (currentHour || 0) * 60 + (currentMinute || 0);

    for (const cfg of configs) {
      const uId = Number(cfg.user_id || cfg.UserId);
      if (!uId) continue;

      // 1. Daily Digest Email Check
      if (cfg.daily_digest_enabled || cfg.DailyDigestEnabled) {
        const targetTime = (cfg.daily_digest_time || cfg.DailyDigestTime || '21:00').trim();
        const [targetHour, targetMinute] = targetTime.split(':').map(Number);
        const targetTotalMinutes = (targetHour || 21) * 60 + (targetMinute || 0);

        // If current IST time has reached or passed the target scheduled time
        if (currentTotalMinutes >= targetTotalMinutes) {
          // Check if already dispatched for today in IST
          const startOfTodayIso = `${istDate}T00:00:00+05:30`;
          const logCheck = await pool.request()
            .input('UserId', sql.Int, uId)
            .input('StartOfToday', sql.NVarChar(40), startOfTodayIso)
            .query(`
              SELECT id FROM email_notification_logs
              WHERE user_id = @UserId
                AND trigger_type = 'DAILY_DIGEST'
                AND sent_at >= @StartOfToday
              LIMIT 1
            `);

          if (!logCheck.recordset || logCheck.recordset.length === 0) {
            console.log(`⏰ [Email Cron] Triggering Daily Digest for user ${uId} (Scheduled: ${targetTime}, Current IST: ${istTimeStr})`);
            const log = await triggerDailyDigest(uId);
            if (log && log.status === 'SENT') {
              sent++;
            }
          }
        }
      }

      // 2. Upcoming EMI Due Date Reminders
      if (cfg.emi_reminders || cfg.EmiReminders) {
        const daysBefore = Number(cfg.emi_days_before || cfg.EmiDaysBefore || 2);
        const { loans } = await getUserMetrics(uId);
        const istDayOfMonth = parseInt(istDate.split('-')[2], 10);

        for (const loan of loans) {
          if (
            !loan.isActive ||
            loan.direction === 'LENT' ||
            loan.isEmiActive === false ||
            Number(loan.currentOutstanding || 0) <= 0 ||
            !loan.monthlyEMI ||
            !loan.emiDayOfMonth ||
            loan.isPaidForCurrentCycle
          ) continue;
          const dueDay = loan.emiDayOfMonth;
          const diffDays = dueDay - istDayOfMonth;

          // If within warning window (e.g., 0 to daysBefore days left)
          if (diffDays >= 0 && diffDays <= daysBefore) {
            // Check if reminder was already sent this month for this loan
            const startOfMonthIso = `${istDate.substring(0, 7)}-01T00:00:00+05:30`;
            const emiLogCheck = await pool.request()
              .input('UserId', sql.Int, uId)
              .input('LoanSubjectPattern', sql.NVarChar(100), `%${loan.loanName}%`)
              .input('StartOfMonth', sql.NVarChar(40), startOfMonthIso)
              .query(`
                SELECT id FROM email_notification_logs
                WHERE user_id = @UserId
                  AND trigger_type = 'EMI_REMINDER'
                  AND subject LIKE @LoanSubjectPattern
                  AND sent_at >= @StartOfMonth
                LIMIT 1
              `);

            if (!emiLogCheck.recordset || emiLogCheck.recordset.length === 0) {
              console.log(`📅 [Email Cron] Triggering EMI reminder for ${loan.loanName} (Due in ${diffDays} days)`);
              const emiLog = await triggerEmiReminder(uId, loan.id, diffDays);
              if (emiLog && emiLog.status === 'SENT') {
                sent++;
              }
            }
          }
        }
      }
    }
  } catch (err: any) {
    console.warn('[Email Cron Runner Error]:', err.message);
  }

  return { checked, sent };
}

// Background Cron Runner for local / long-running server
let emailCronInterval: NodeJS.Timeout | null = null;
export function startEmailCronRunner() {
  if (emailCronInterval) return;
  // Run once immediately on startup
  setTimeout(() => {
    checkAndDispatchDueEmails().catch(e => console.warn('Initial email check error:', e));
  }, 5000);

  // Then check every 60 seconds
  emailCronInterval = setInterval(async () => {
    try {
      await checkAndDispatchDueEmails();
    } catch (e: any) {
      console.warn('Error in email cron runner:', e.message);
    }
  }, 60 * 1000);
}
