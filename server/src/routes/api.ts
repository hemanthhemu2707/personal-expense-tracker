import { Router } from 'express';
import { login, register, getProfile, updateMonthlyIncome } from '../controllers/authController';
import { getExpenses, createExpense, updateExpense, deleteExpense, syncOfflineExpenses } from '../controllers/expenseController';
import { getLoans, getLoanById, logLoanRepayment, adjustLoanBalance, createLoan } from '../controllers/loanController';
import { getDashboardData } from '../controllers/dashboardController';
import { getCategories, getPaymentMethods, createCategory, updateCategory, deleteCategory } from '../controllers/categoryController';
import { exportExpensesCSV } from '../controllers/exportController';
import { authMiddleware } from '../middleware/authMiddleware';
import { getDbStatus } from '../config/db';

const router = Router();

// Health & Status
router.get('/health', (req, res) => {
  res.json({
    status: 'online',
    timestamp: new Date().toISOString(),
    database: getDbStatus()
  });
});

// Authentication
router.post('/auth/register', register);
router.post('/auth/login', login);
router.get('/auth/profile', authMiddleware, getProfile);
router.put('/auth/income', authMiddleware, updateMonthlyIncome);

// Dashboard Aggregations & Metrics
router.get('/dashboard', authMiddleware, getDashboardData);

// Expenses
router.get('/expenses', authMiddleware, getExpenses);
router.post('/expenses', authMiddleware, createExpense);
router.put('/expenses/:id', authMiddleware, updateExpense);
router.delete('/expenses/:id', authMiddleware, deleteExpense);
router.post('/expenses/sync-offline', authMiddleware, syncOfflineExpenses);

// Loans & Debts
router.get('/loans', authMiddleware, getLoans);
router.post('/loans', authMiddleware, createLoan);
router.get('/loans/:id', authMiddleware, getLoanById);
router.post('/loans/:id/repay', authMiddleware, logLoanRepayment);
router.put('/loans/:id/adjust', authMiddleware, adjustLoanBalance);

// Categories & Payment Methods
router.get('/categories', getCategories);
router.post('/categories', createCategory);
router.put('/categories/:id', updateCategory);
router.delete('/categories/:id', deleteCategory);
router.get('/payment-methods', getPaymentMethods);

// Export
router.get('/export/csv', authMiddleware, exportExpensesCSV);

export default router;
