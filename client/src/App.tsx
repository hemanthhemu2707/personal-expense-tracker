import React, { useState, useEffect, useCallback } from 'react';
import {
  DashboardPayload,
  CreateExpenseDTO,
  Expense,
  formatINR,
  formatDateIndian,
  User
} from '@expense-tracker/shared';
import { api } from './services/api';
import { getOfflineQueue } from './services/offlineSync';
import { Navbar } from './components/Layout/Navbar';
import { BottomNav } from './components/Layout/BottomNav';
import { EmotionalVibeBanner } from './components/Dashboard/EmotionalVibeBanner';
import { MetricsGrid } from './components/Dashboard/MetricsGrid';
import { SpendingCharts } from './components/Dashboard/SpendingCharts';
import { AnalyticsView } from './components/Analytics/AnalyticsView';
import { QuickExpenseModal } from './components/Expenses/QuickExpenseModal';
import { LoanListView } from './components/Loans/LoanListView';
import { LoanRemindersCard } from './components/Dashboard/LoanRemindersCard';
import { TransactionHistoryView } from './components/Expenses/TransactionHistoryView';
import { AuthModal } from './components/Auth/AuthModal';
import { ProfileModal } from './components/Profile/ProfileModal';
import { CategoryManageModal } from './components/Categories/CategoryManageModal';
import { BudgetConfigModal } from './components/Budget/BudgetConfigModal';
import { EmailConfigModal } from './components/Notifications/EmailConfigModal';
import { CreditMoneyModal } from './components/Bank/CreditMoneyModal';
import { BankActionModal } from './components/Bank/BankActionModal';
import { DocumentsView } from './components/Documents/DocumentsView';
import { ErrorBoundary } from './components/Common/ErrorBoundary';
import {
  Plus,
  LayoutDashboard,
  ReceiptText,
  Landmark,
  BarChart2,
  Trash2,
  Pencil,
  ArrowRight,
  TrendingDown,
  AlertCircle,
  RefreshCw,
  Tag,
  FolderLock,
  User as UserIcon
} from 'lucide-react';

export const App: React.FC = () => {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('token'));
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('token')));
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'expenses' | 'debts' | 'analytics' | 'documents'>('dashboard');

  // Modals
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [isAuthOpen, setIsAuthOpen] = useState(!localStorage.getItem('token'));
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isCategoriesOpen, setIsCategoriesOpen] = useState(false);
  const [isBudgetConfigOpen, setIsBudgetConfigOpen] = useState(false);
  const [isEmailConfigOpen, setIsEmailConfigOpen] = useState(false);
  const [isCreditMoneyOpen, setIsCreditMoneyOpen] = useState(false);
  const [creditBankId, setCreditBankId] = useState<number | undefined>(undefined);
  const [isBankActionOpen, setIsBankActionOpen] = useState(false);
  const [bankActionTab, setBankActionTab] = useState<'transfer' | 'credit' | 'reconcile' | 'history' | 'add'>('transfer');
  const [bankActionBankId, setBankActionBankId] = useState<number | undefined>(undefined);

  // Connectivity
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [offlineCount, setOfflineCount] = useState(getOfflineQueue().length);

  // Unregister any stale legacy service worker from old projects
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then(registrations => {
        registrations.forEach(r => r.unregister());
      });
    }
  }, []);

  // Fetch all dashboard data
  const loadData = useCallback(async (isInitial = false) => {
    if (isInitial) setLoading(true);
    else setRefreshing(true);
    setErrorMessage(null);

    try {
      if (navigator.onLine) {
        try {
          const synced = await api.flushOffline();
          if (synced > 0) {
            console.log(`Synced ${synced} offline expenses.`);
          }
        } catch (e) {}
      }

      const res = await api.getDashboard();
      if (res && res.metrics) {
        setData(res);
      } else {
        throw new Error('Received empty dashboard payload from server');
      }
      setOfflineCount(getOfflineQueue().length);
    } catch (err: any) {
      console.error('Failed to load dashboard data:', err);
      setErrorMessage(err.message || 'Could not connect to API server.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const storedToken = localStorage.getItem('token');
    if (storedToken) {
      setToken(storedToken);
      loadData(true);
    } else {
      setLoading(false);
      setIsAuthOpen(true);
    }

    const handleOnline = () => {
      setIsOnline(true);
      if (localStorage.getItem('token')) {
        api.flushOffline().then(() => loadData(false));
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [loadData]);

  // Handle Quick Add Expense
  const handleQuickAdd = async (dto: CreateExpenseDTO): Promise<boolean> => {
    try {
      await api.createExpense(dto);
      await loadData(false);
      setOfflineCount(getOfflineQueue().length);
      return true;
    } catch (err: any) {
      alert(err.message || 'Failed to add expense');
      return false;
    }
  };

  // Handle Update Expense
  const handleUpdateExpense = async (id: number, dto: CreateExpenseDTO): Promise<boolean> => {
    try {
      await api.updateExpense(id, dto);
      await loadData(false);
      setEditingExpense(null);
      return true;
    } catch (err: any) {
      alert(err.message || 'Failed to update expense');
      return false;
    }
  };

  // Handle Delete Expense
  const handleDeleteExpense = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this expense?')) return;
    try {
      await api.deleteExpense(id);
      await loadData(false);
    } catch (err: any) {
      alert(err.message || 'Failed to delete expense');
    }
  };

  // Handle Income Update
  const handleUpdateIncome = async (newIncome: number) => {
    try {
      await api.updateMonthlyIncome(newIncome);
      await loadData(false);
    } catch (err: any) {
      alert(err.message || 'Failed to update income');
    }
  };

  // Handle Budget & Salary Cycle Update
  const handleUpdateBudgetConfig = async (config: any): Promise<boolean> => {
    try {
      await api.updateBudgetConfig(config);
      await loadData(false);
      return true;
    } catch (err: any) {
      alert(err.message || 'Failed to update budget configuration');
      return false;
    }
  };

  // Handle Logout
  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setData(null);
    setIsProfileOpen(false);
    setIsAuthOpen(true);
  };

  // Handle Auth Success
  const handleAuthSuccess = (user: User) => {
    const currentToken = localStorage.getItem('token');
    setToken(currentToken);
    setIsAuthOpen(false);
    loadData(true);
  };

  // If unauthenticated, present the clean Sign-In Screen directly
  if (!token) {
    return (
      <div
        className="d-flex flex-column align-items-center justify-content-center min-vh-100 text-light px-3"
        style={{ background: '#070a13' }}
      >
        <AuthModal
          isOpen={true}
          dismissible={false}
          onClose={() => {}}
          onAuthSuccess={handleAuthSuccess}
        />
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div
        className="d-flex flex-column align-items-center justify-content-center min-vh-100 text-light px-3"
        style={{ background: '#070a13' }}
      >
        <div className="spinner-border text-emerald mb-3" role="status" style={{ width: '3rem', height: '3rem' }}>
          <span className="visually-hidden">Loading...</span>
        </div>
        <h5 className="fw-bold mb-1">Loading Financial Dashboard...</h5>
        <span className="text-dim fs-8">Syncing your secure encrypted records...</span>
      </div>
    );
  }

  if (!data) {
    return (
      <div
        className="d-flex flex-column align-items-center justify-content-center min-vh-100 text-light px-3"
        style={{ background: '#070a13' }}
      >
        <div className="p-3 rounded-circle bg-danger bg-opacity-20 text-danger mb-3">
          <AlertCircle size={36} />
        </div>
        <h5 className="fw-bold mb-2">Unable to Load Dashboard</h5>
        <p className="text-dim fs-8 text-center max-w-md mb-3">
          {errorMessage || 'Connection to the API timed out or server is booting.'}
        </p>
        <div className="d-flex gap-2">
          <button
            className="btn btn-success d-flex align-items-center gap-2 fw-bold px-4 py-2 rounded-4"
            onClick={() => loadData(true)}
          >
            <RefreshCw size={16} /> Retry
          </button>
          <button
            className="btn btn-outline-light d-flex align-items-center gap-2 fw-bold px-4 py-2 rounded-4"
            onClick={() => setIsAuthOpen(true)}
          >
            <UserIcon size={16} /> Sign In
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ background: 'var(--ios-bg)', minHeight: '100vh', width: '100%', maxWidth: '100vw', overflowX: 'hidden' }}>
      {/* iOS Styled Glass Navbar */}
      <Navbar
        onOpenQuickAdd={() => setIsQuickAddOpen(true)}
        dbStatus={(data as any).dbStatus}
        user={data.user}
        onRefresh={() => loadData(false)}
        isRefreshing={refreshing}
        isOnline={isOnline}
        offlineCount={offlineCount}
        onOpenProfile={() => setIsProfileOpen(true)}
        onOpenCategories={() => setIsCategoriesOpen(true)}
        onOpenEmailConfig={() => setIsEmailConfigOpen(true)}
        onOpenDocuments={() => setActiveTab('documents')}
      />

      <div className="container-fluid px-3 px-md-4 app-content-body">
        {/* Desktop Tab Selector Pills */}
        <div className="d-none d-lg-flex align-items-center gap-2 mb-4">
          <button
            className={`btn btn-sm ${
              activeTab === 'dashboard'
                ? 'btn-success text-white fw-bold'
                : 'btn-outline-secondary text-light'
            } px-3 py-2 rounded-4`}
            style={activeTab === 'dashboard' ? { background: '#30d158', borderColor: '#30d158' } : {}}
            onClick={() => setActiveTab('dashboard')}
          >
            <LayoutDashboard size={16} className="me-1" /> Dashboard
          </button>
          <button
            className={`btn btn-sm ${
              activeTab === 'expenses'
                ? 'btn-success text-white fw-bold'
                : 'btn-outline-secondary text-light'
            } px-3 py-2 rounded-4`}
            style={activeTab === 'expenses' ? { background: '#30d158', borderColor: '#30d158' } : {}}
            onClick={() => setActiveTab('expenses')}
          >
            <ReceiptText size={16} className="me-1" /> Expenses & Ledger
          </button>
          <button
            className={`btn btn-sm ${
              activeTab === 'debts'
                ? 'btn-success text-white fw-bold'
                : 'btn-outline-secondary text-light'
            } px-3 py-2 rounded-4`}
            style={activeTab === 'debts' ? { background: '#30d158', borderColor: '#30d158' } : {}}
            onClick={() => setActiveTab('debts')}
          >
            <Landmark size={16} className="me-1" /> Debts & Loans ({data.loans.length})
          </button>
          <button
            className={`btn btn-sm ${
              activeTab === 'documents'
                ? 'btn-success text-white fw-bold'
                : 'btn-outline-secondary text-light'
            } px-3 py-2 rounded-4`}
            style={activeTab === 'documents' ? { background: '#10b981', borderColor: '#10b981' } : {}}
            onClick={() => setActiveTab('documents')}
          >
            <FolderLock size={16} className="me-1" /> My Documents
          </button>
          <button
            className={`btn btn-sm ${
              activeTab === 'analytics'
                ? 'btn-success text-white fw-bold'
                : 'btn-outline-secondary text-light'
            } px-3 py-2 rounded-4`}
            style={activeTab === 'analytics' ? { background: '#30d158', borderColor: '#30d158' } : {}}
            onClick={() => setActiveTab('analytics')}
          >
            <BarChart2 size={16} className="me-1" /> Analytics & Reports
          </button>
          <button
            className="btn btn-sm btn-outline-secondary text-light px-3 py-2 rounded-4 ms-auto d-flex align-items-center gap-1"
            onClick={() => setIsCategoriesOpen(true)}
          >
            <Tag size={16} /> Edit Categories
          </button>
        </div>

        {/* TAB 1: DASHBOARD VIEW */}
        {activeTab === 'dashboard' && (
          <div>
            {/* Dynamic Emotional Vibe Banner */}
            <ErrorBoundary fallbackTitle="Could not load vibe banner">
              <EmotionalVibeBanner metrics={data.metrics} />
            </ErrorBoundary>

            {/* Core Metric Grid */}
            <ErrorBoundary fallbackTitle="Could not load metrics grid">
              <MetricsGrid
                metrics={data.metrics}
                bankAccounts={data.bankAccounts}
                onUpdateIncome={handleUpdateIncome}
                onOpenBudgetConfig={() => setIsBudgetConfigOpen(true)}
                onOpenCreditMoney={(bankId) => {
                  setBankActionTab('credit');
                  setBankActionBankId(bankId);
                  setIsBankActionOpen(true);
                }}
                onOpenBankAction={(tab, bankId) => {
                  setBankActionTab(tab || 'transfer');
                  setBankActionBankId(bankId);
                  setIsBankActionOpen(true);
                }}
              />
            </ErrorBoundary>

            {/* Spending Trajectory & Category Doughnut */}
            <ErrorBoundary fallbackTitle="Could not load spending charts">
              <SpendingCharts
                dailySpendingHistory={data.dailySpendingHistory}
                categoryDistribution={data.categoryDistribution}
                dailyTarget={data.metrics.dailyTarget}
              />
            </ErrorBoundary>

            {/* Loan Due Dates & Deduction Reminders Banner */}
            <ErrorBoundary fallbackTitle="Could not load loan reminders">
              <LoanRemindersCard
                loans={data.loans || []}
                bankAccounts={data.bankAccounts}
                onNavigateToDebts={() => setActiveTab('debts')}
                onOpenRepay={() => setActiveTab('debts')}
                onOpenAck={() => setActiveTab('debts')}
              />
            </ErrorBoundary>

            {/* Recent Expenses Fast Snapshot */}
            <div className="glass-card p-3 p-xl-4 mb-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <div className="d-flex align-items-center gap-2">
                  <ReceiptText size={18} className="text-emerald" />
                  <h6 className="fw-bold text-white mb-0">Recent Daily Expenses</h6>
                </div>
                <button
                  className="btn btn-sm btn-link text-emerald text-decoration-none fw-bold p-0 d-flex align-items-center gap-1"
                  onClick={() => setActiveTab('expenses')}
                >
                  View Full Ledger <ArrowRight size={14} />
                </button>
              </div>

              {/* Mobile-Friendly Expense List View */}
              <div className="d-md-none">
                {data.recentExpenses && data.recentExpenses.length > 0 ? (
                  <div className="d-flex flex-column gap-2">
                    {data.recentExpenses.map(exp => (
                      <div
                        key={exp.id}
                        className="p-2.5 rounded-3 d-flex align-items-center justify-content-between border border-white border-opacity-10"
                        style={{ background: 'rgba(255, 255, 255, 0.03)' }}
                      >
                        <div className="d-flex align-items-center gap-2.5">
                          <div
                            className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0"
                            style={{ width: '36px', height: '36px', background: 'rgba(255, 255, 255, 0.07)', fontSize: '16px' }}
                          >
                            {exp.categoryIcon || '📦'}
                          </div>
                          <div>
                            <div className="fw-semibold text-white fs-7 text-truncate" style={{ maxWidth: '170px' }}>
                              {exp.description || exp.categoryName || 'Expense'}
                            </div>
                            <div className="d-flex align-items-center gap-1 fs-8 text-dim">
                              <span>{formatDateIndian(exp.expenseDate)}</span>
                              <span>•</span>
                              <span>{exp.paymentMethodName || 'UPI'}</span>
                              {exp.bankName && (
                                <>
                                  <span>•</span>
                                  <span className="text-info">{exp.bankName}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="d-flex align-items-center gap-1">
                          <span className="mono-font fw-bold fs-7 text-white me-1">
                            {formatINR(exp.amount)}
                          </span>
                          <button
                            type="button"
                            className="btn btn-sm btn-link text-dim text-hover-info p-1"
                            onClick={() => {
                              setEditingExpense(exp);
                              setIsQuickAddOpen(true);
                            }}
                            title="Edit"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-link text-dim text-hover-danger p-1"
                            onClick={() => handleDeleteExpense(exp.id)}
                            title="Delete"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-4 text-dim fs-8">
                    No expenses logged yet. Tap '+' to record your first transaction!
                  </div>
                )}
              </div>

              {/* Desktop Table View */}
              <div className="table-responsive d-none d-md-block">
                <table className="table table-dark table-hover align-middle mb-0" style={{ background: 'transparent' }}>
                  <thead>
                    <tr className="text-dim fs-8 text-uppercase">
                      <th>Date</th>
                      <th>Category</th>
                      <th>Payment Mode</th>
                      <th>Account</th>
                      <th>Description</th>
                      <th className="text-end">Amount</th>
                      <th className="text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recentExpenses && data.recentExpenses.length > 0 ? (
                      data.recentExpenses.map(exp => (
                        <tr key={exp.id}>
                          <td className="mono-font fs-8 text-light">{formatDateIndian(exp.expenseDate)}</td>
                          <td>
                            <span className="badge-soft badge-soft-info">
                              {exp.categoryIcon || '📦'} {exp.categoryName || 'Other'}
                            </span>
                          </td>
                          <td className="text-dim fs-8">{exp.paymentMethodName || 'UPI'}</td>
                          <td className="text-dim fs-8">{exp.bankName || '—'}</td>
                          <td className="text-light fs-8">{exp.description || '—'}</td>
                          <td className="text-end mono-font fw-bold fs-7 text-white">
                            {formatINR(exp.amount)}
                          </td>
                          <td className="text-center">
                            <div className="d-flex align-items-center justify-content-center gap-1">
                              <button
                                type="button"
                                className="btn btn-sm btn-link text-dim text-hover-info p-0"
                                onClick={() => {
                                  setEditingExpense(exp);
                                  setIsQuickAddOpen(true);
                                }}
                                title="Edit"
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-link text-dim text-hover-danger p-0"
                                onClick={() => handleDeleteExpense(exp.id)}
                                title="Delete"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={7} className="text-center py-4 text-dim">
                          No expenses logged yet. Tap '+' to record your first transaction!
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: EXPENSES & FULL LEDGER */}
        {activeTab === 'expenses' && (
          <ErrorBoundary fallbackTitle="Could not load transaction history">
            <TransactionHistoryView
              expenses={data.recentExpenses || []}
              categories={data.categories || []}
              paymentMethods={data.paymentMethods || []}
              bankAccounts={data.bankAccounts || []}
              onDelete={handleDeleteExpense}
              onEdit={(exp) => {
                setEditingExpense(exp);
                setIsQuickAddOpen(true);
              }}
              onRefresh={() => loadData(false)}
            />
          </ErrorBoundary>
        )}

        {/* TAB 3: LOANS & DEBT TRACKER MODULE */}
        {activeTab === 'debts' && (
          <ErrorBoundary fallbackTitle="Could not load loan tracker">
            <LoanListView
              loans={data.loans || []}
              bankAccounts={data.bankAccounts}
              loanCategories={data.loanCategories}
              monthlyIncome={data.user?.monthlyIncome}
              onOpenCategoryManager={() => setIsCategoriesOpen(true)}
              onRefresh={() => loadData(false)}
            />
          </ErrorBoundary>
        )}

        {/* TAB 4: ANALYTICS & REPORTS */}
        {activeTab === 'analytics' && (
          <ErrorBoundary fallbackTitle="Could not load financial analytics">
            <AnalyticsView
              metrics={data.metrics}
              loans={data.loans || []}
              bankAccounts={data.bankAccounts}
              dailySpendingHistory={data.dailySpendingHistory || []}
              categoryDistribution={data.categoryDistribution || []}
            />
          </ErrorBoundary>
        )}

        {/* TAB 5: MY DOCUMENTS & SECURE VAULT */}
        {activeTab === 'documents' && (
          <ErrorBoundary fallbackTitle="Could not load document vault">
            <DocumentsView />
          </ErrorBoundary>
        )}
      </div>

      {/* Floating Action Button (+) - Desktop only; on mobile the bottom dock center hero button handles entry */}
      <button
        className="ios-fab d-none d-lg-flex"
        onClick={() => {
          setEditingExpense(null);
          setIsQuickAddOpen(true);
        }}
        title="Quick Add Expense (<5-10s)"
      >
        <Plus size={30} />
      </button>

      {/* Ultra-Fast Quick Expense Modal with Dynamic Bank Account Deduction */}
      <QuickExpenseModal
        isOpen={isQuickAddOpen}
        onClose={() => {
          setIsQuickAddOpen(false);
          setEditingExpense(null);
        }}
        expenseToEdit={editingExpense}
        categories={data.categories || []}
        paymentMethods={data.paymentMethods || []}
        bankAccounts={data.bankAccounts || []}
        onSubmit={handleQuickAdd}
        onUpdate={handleUpdateExpense}
        dailyTarget={data.metrics.dailyTarget}
        spentToday={data.metrics.spentToday}
        onOpenCategoryManager={() => setIsCategoriesOpen(true)}
      />

      {/* Category Management Modal (Edit / Add Categories) */}
      <CategoryManageModal
        isOpen={isCategoriesOpen}
        onClose={() => setIsCategoriesOpen(false)}
        categories={data.categories || []}
        loanCategories={data.loanCategories || []}
        onRefresh={() => loadData(false)}
      />

      {/* User Profile & Settings Modal */}
      <ProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        user={data.user}
        dbStatus={(data as any).dbStatus}
        onUpdateIncome={handleUpdateIncome}
        onOpenCategories={() => setIsCategoriesOpen(true)}
        onOpenBudgetConfig={() => setIsBudgetConfigOpen(true)}
        onOpenEmailConfig={() => setIsEmailConfigOpen(true)}
        onLogout={handleLogout}
      />

      {/* Daily Budget & Salary Cycle Configuration Modal */}
      <BudgetConfigModal
        isOpen={isBudgetConfigOpen}
        onClose={() => setIsBudgetConfigOpen(false)}
        user={data.user}
        metrics={data.metrics}
        onSave={handleUpdateBudgetConfig}
      />

      {/* Automated Email Notifications & Trigger Configuration */}
      <EmailConfigModal
        isOpen={isEmailConfigOpen}
        onClose={() => setIsEmailConfigOpen(false)}
        user={data.user}
      />

      {/* Credit Money / Inflow Modal */}
      <CreditMoneyModal
        isOpen={isCreditMoneyOpen}
        onClose={() => setIsCreditMoneyOpen(false)}
        bankAccounts={data.bankAccounts}
        defaultBankId={creditBankId}
        onSuccess={() => loadData(false)}
      />

      {/* Comprehensive Bank Operations Modal: Transfer, Credit Inflow, Reconcile & Audit History */}
      <BankActionModal
        isOpen={isBankActionOpen}
        onClose={() => setIsBankActionOpen(false)}
        bankAccounts={data.bankAccounts}
        initialTab={bankActionTab}
        defaultBankId={bankActionBankId}
        onSuccess={() => loadData(false)}
      />

      {/* Login & Register Modal */}
      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        onAuthSuccess={handleAuthSuccess}
        dismissible={Boolean(token)}
      />

      {/* iOS Floating Dock (Bottom Nav) with Central Hero '+' button */}
      <BottomNav
        currentTab={activeTab}
        onTabChange={tab => setActiveTab(tab as any)}
        onOpenQuickAdd={() => {
          setEditingExpense(null);
          setIsQuickAddOpen(true);
        }}
        onOpenProfile={() => setIsProfileOpen(true)}
        onOpenCategories={() => setIsCategoriesOpen(true)}
      />
    </div>
  );
};
