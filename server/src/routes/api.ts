import { Router } from 'express';
import { login, register, getProfile, updateMonthlyIncome, updateBudgetConfig } from '../controllers/authController';
import { getExpenses, createExpense, updateExpense, deleteExpense, syncOfflineExpenses } from '../controllers/expenseController';
import {
  getLoans,
  getLoanById,
  getAllLoanRepayments,
  logLoanRepayment,
  adjustLoanBalance,
  createLoan,
  updateLoan,
  deleteLoan,
  updateEmiCommitment,
  acknowledgeReceivedPayment,
  deleteLoanRepayment,
  updateLoanRepayment
} from '../controllers/loanController';
import {
  getBankAccounts,
  createBankAccount,
  deleteBankAccount,
  creditBankAccount,
  transferBetweenAccounts,
  reconcileAccountBalance,
  adjustBankAccountBalance,
  getBankTransactions,
  deleteBankTransaction
} from '../controllers/bankAccountController';
import { getDashboardData, getAnalyticsTrace } from '../controllers/dashboardController';
import {
  getCategories,
  getPaymentMethods,
  createCategory,
  updateCategory,
  deleteCategory,
  getLoanCategories,
  createLoanCategory,
  updateLoanCategory,
  deleteLoanCategory
} from '../controllers/categoryController';
import { exportExpensesCSV } from '../controllers/exportController';
import {
  getEmailConfig,
  updateEmailConfig,
  sendTestNotification,
  getEmailLogsHandler,
  getTemplatePreviewHandler,
  triggerDailyDigestHandler,
  getVapidKeyHandler,
  subscribePushHandler,
  unsubscribePushHandler,
  testPushHandler,
  cronPushHandler,
  cronDailyEmailHandler
} from '../controllers/notificationController';
import {
  getDocuments,
  getDocumentById,
  createDocument,
  updateDocument,
  deleteDocument,
  getDocumentFolders
} from '../controllers/documentController';
import {
  getPlannedEvents,
  createPlannedEvent,
  togglePlannedEvent,
  deletePlannedEvent
} from '../controllers/plannedEventController';
import { authMiddleware } from '../middleware/authMiddleware';
import { getDbStatus } from '../config/db';
import { isBlobStorageConfigured } from '../services/blobStorageService';

const router = Router();

// Health & Status
router.get('/health', (req, res) => {
  res.json({
    status: 'online',
    timestamp: new Date().toISOString(),
    database: getDbStatus(),
    fileStorage: isBlobStorageConfigured() ? 'Vercel Blob (Private Store)' : 'PostgreSQL Fallback'
  });
});

// Authentication & Profile Settings
router.post('/auth/register', register);
router.post('/auth/login', login);
router.get('/auth/profile', authMiddleware, getProfile);
router.put('/auth/income', authMiddleware, updateMonthlyIncome);
router.put('/auth/budget-config', authMiddleware, updateBudgetConfig);

// Dashboard Aggregations & Metrics
router.get('/dashboard', authMiddleware, getDashboardData);
router.get('/analytics/trace', authMiddleware, getAnalyticsTrace);

// Expenses
router.get('/expenses', authMiddleware, getExpenses);
router.post('/expenses', authMiddleware, createExpense);
router.put('/expenses/:id', authMiddleware, updateExpense);
router.delete('/expenses/:id', authMiddleware, deleteExpense);
router.post('/expenses/sync-offline', authMiddleware, syncOfflineExpenses);

// Loans, Debts & Lending Acknowledgements
router.get('/loans', authMiddleware, getLoans);
router.get('/loans/repayments', authMiddleware, getAllLoanRepayments);
router.post('/loans', authMiddleware, createLoan);
router.get('/loans/:id', authMiddleware, getLoanById);
router.put('/loans/:id', authMiddleware, updateLoan);
router.delete('/loans/:id', authMiddleware, deleteLoan);
router.post('/loans/:id/repay', authMiddleware, logLoanRepayment);
router.put('/loans/:id/adjust', authMiddleware, adjustLoanBalance);
router.put('/loans/:id/emi-commitment', authMiddleware, updateEmiCommitment);
router.post('/loans/:id/acknowledge-payment', authMiddleware, acknowledgeReceivedPayment);
router.delete('/loans/repayments/:repaymentId', authMiddleware, deleteLoanRepayment);
router.put('/loans/repayments/:repaymentId', authMiddleware, updateLoanRepayment);

// Bank Accounts, Transfers, Credits & Balance Reconciliation
router.get('/bank-accounts', authMiddleware, getBankAccounts);
router.post('/bank-accounts', authMiddleware, createBankAccount);
router.delete('/bank-accounts/:id', authMiddleware, deleteBankAccount);
router.post('/bank-accounts/credit', authMiddleware, creditBankAccount);
router.post('/bank-accounts/transfer', authMiddleware, transferBetweenAccounts);
router.post('/bank-accounts/:id/reconcile', authMiddleware, reconcileAccountBalance);
router.put('/bank-accounts/:id', authMiddleware, adjustBankAccountBalance);
router.get('/bank-accounts/transactions', authMiddleware, getBankTransactions);
router.delete('/bank-accounts/transactions/:id', authMiddleware, deleteBankTransaction);

// Categories & Payment Methods
router.get('/categories', getCategories);
router.post('/categories', createCategory);
router.put('/categories/:id', updateCategory);
router.delete('/categories/:id', deleteCategory);
router.get('/payment-methods', getPaymentMethods);

// Loan Categories
router.get('/loan-categories', getLoanCategories);
router.post('/loan-categories', createLoanCategory);
router.put('/loan-categories/:id', updateLoanCategory);
router.delete('/loan-categories/:id', deleteLoanCategory);

// Export
router.get('/export/csv', authMiddleware, exportExpensesCSV);

// Notifications & Email Automation
router.get('/notifications/config', authMiddleware, getEmailConfig);
router.put('/notifications/config', authMiddleware, updateEmailConfig);
router.post('/notifications/test', authMiddleware, sendTestNotification);
router.get('/notifications/logs', authMiddleware, getEmailLogsHandler);
router.get('/notifications/preview/:type', authMiddleware, getTemplatePreviewHandler);
router.post('/notifications/trigger-digest', authMiddleware, triggerDailyDigestHandler);

// Background Mobile Web Push Notifications (APNs / FCM via VAPID)
router.get('/notifications/vapid-key', getVapidKeyHandler);
router.post('/notifications/push-subscribe', authMiddleware, subscribePushHandler);
router.post('/notifications/push-unsubscribe', authMiddleware, unsubscribePushHandler);
router.post('/notifications/push-test', authMiddleware, testPushHandler);
router.all('/notifications/push-cron', cronPushHandler);
router.all('/notifications/daily-cron', cronDailyEmailHandler);

// My Documents & File Vault
router.get('/documents', authMiddleware, getDocuments);
router.get('/documents/folders', authMiddleware, getDocumentFolders);
router.get('/documents/:id', authMiddleware, getDocumentById);
router.post('/documents', authMiddleware, createDocument);
router.put('/documents/:id', authMiddleware, updateDocument);
router.delete('/documents/:id', authMiddleware, deleteDocument);

// Planned Events & ERP Custom Spikes
router.get('/planned-events', authMiddleware, getPlannedEvents);
router.post('/planned-events', authMiddleware, createPlannedEvent);
router.patch('/planned-events/:id', authMiddleware, togglePlannedEvent);
router.delete('/planned-events/:id', authMiddleware, deletePlannedEvent);

export default router;
