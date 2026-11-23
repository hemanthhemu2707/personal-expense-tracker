import React, { useState, useEffect, useCallback, useRef, Suspense, lazy } from 'react';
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
import { LoanRemindersCard } from './components/Dashboard/LoanRemindersCard';
import { SpendLeakageInsights } from './components/Dashboard/SpendLeakageInsights';
import { PaydayAllocationModal } from './components/Dashboard/PaydayAllocationModal';
import { FinancialHealthScoreCard } from './components/Dashboard/FinancialHealthScoreCard';
import { UpcomingBillsBanner } from './components/Dashboard/UpcomingBillsBanner';
import { CategoryBudgetAlertBanner } from './components/Dashboard/CategoryBudgetAlertBanner';
import { AppLockModal } from './components/Common/AppLockModal';
import { DeleteConfirmModal } from './components/Common/DeleteConfirmModal';
import { DashboardSkeleton } from './components/Dashboard/DashboardSkeleton';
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
  User as UserIcon,
  Share2,
  Download,
  Smartphone,
  FileText,
  X
} from 'lucide-react';
import { shareDailySummaryToWhatsApp, downloadJsonBackup } from './services/shareService';
import { exportMonthlyFinancialDigestPDF } from './services/exportService';
import { haptics } from './utils/haptics';

// ============================================================================
// LAZY-LOADED TABS & MODALS (Reduces initial bundle by ~85% for instant boot!)
// ============================================================================
const AnalyticsView = lazy(() => import('./components/Analytics/AnalyticsView').then(m => ({ default: m.AnalyticsView })));
const DocumentsView = lazy(() => import('./components/Documents/DocumentsView').then(m => ({ default: m.DocumentsView })));
const LoanListView = lazy(() => import('./components/Loans/LoanListView').then(m => ({ default: m.LoanListView })));
const TransactionHistoryView = lazy(() => import('./components/Expenses/TransactionHistoryView').then(m => ({ default: m.TransactionHistoryView })));

// Modals
const QuickExpenseModal = lazy(() => import('./components/Expenses/QuickExpenseModal').then(m => ({ default: m.QuickExpenseModal })));
const ProfileModal = lazy(() => import('./components/Profile/ProfileModal').then(m => ({ default: m.ProfileModal })));
const CategoryManageModal = lazy(() => import('./components/Categories/CategoryManageModal').then(m => ({ default: m.CategoryManageModal })));
const BudgetConfigModal = lazy(() => import('./components/Budget/BudgetConfigModal').then(m => ({ default: m.BudgetConfigModal })));
const EmailConfigModal = lazy(() => import('./components/Notifications/EmailConfigModal').then(m => ({ default: m.EmailConfigModal })));
const CreditMoneyModal = lazy(() => import('./components/Bank/CreditMoneyModal').then(m => ({ default: m.CreditMoneyModal })));
const BankActionModal = lazy(() => import('./components/Bank/BankActionModal').then(m => ({ default: m.BankActionModal })));
const AuthModal = lazy(() => import('./components/Auth/AuthModal').then(m => ({ default: m.AuthModal })));
const SubscriptionsModal = lazy(() => import('./components/Subscriptions/SubscriptionsModal').then(m => ({ default: m.SubscriptionsModal })));
const SplitBillModal = lazy(() => import('./components/Expenses/SplitBillModal').then(m => ({ default: m.SplitBillModal })));

// ============================================================================
// STALE-WHILE-REVALIDATE LOCAL CACHE (Instant 0ms First Paint on returning visits!)
// ============================================================================
const CACHE_KEY = 'fintracker_dashboard_cache_v2';

function getCachedDashboard(): DashboardPayload | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed) return null;
    const envelope = parsed.payload ? parsed : { payload: parsed, timestamp: 0, dateStr: '' };
    const now = Date.now();
    const todayStr = new Date().toISOString().split('T')[0];
    // Invalidate if from a different day or older than 5 minutes to prevent stale instance data
    if (envelope.dateStr !== todayStr || (now - (envelope.timestamp || 0)) > 300000) {
      localStorage.removeItem(CACHE_KEY);
      return null;
    }
    const pl = envelope.payload;
    if (pl && pl.metrics && pl.user) return pl;
    return null;
  } catch {
    return null;
  }
}

function setCachedDashboard(payload: DashboardPayload) {
  try {
    const envelope = {
      timestamp: Date.now(),
      dateStr: new Date().toISOString().split('T')[0],
      payload
    };
    localStorage.setItem(CACHE_KEY, JSON.stringify(envelope));
  } catch {}
}

const TabLoadingFallback: React.FC = () => (
  <div className="d-flex flex-column align-items-center justify-content-center py-5">
    <div className="spinner-border text-emerald mb-2" role="status" style={{ width: '2.5rem', height: '2.5rem' }}>
      <span className="visually-hidden">Loading tab...</span>
    </div>
    <span className="text-dim fs-8">Loading view...</span>
  </div>
);

export const App: React.FC = () => {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('token'));
  
  // Instant SWR state initialization from local cache: 0ms first render!
  const [data, setData] = useState<DashboardPayload | null>(() => getCachedDashboard());
  const dataRef = useRef<DashboardPayload | null>(data);
  dataRef.current = data;

  const [loading, setLoading] = useState<boolean>(() => !getCachedDashboard() && Boolean(localStorage.getItem('token')));
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'expenses' | 'debts' | 'analytics' | 'documents'>('dashboard');
  const [showAllDashboardExpenses, setShowAllDashboardExpenses] = useState(false);

  // Modals state
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [isAuthOpen, setIsAuthOpen] = useState(!localStorage.getItem('token'));
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isCategoriesOpen, setIsCategoriesOpen] = useState(false);
  const [isBudgetConfigOpen, setIsBudgetConfigOpen] = useState(false);
  const [isPaydayModalOpen, setIsPaydayModalOpen] = useState(false);
  const [isSubscriptionsOpen, setIsSubscriptionsOpen] = useState(false);
  const [isSplitBillOpen, setIsSplitBillOpen] = useState(false);
  const [splitBillAmount, setSplitBillAmount] = useState<number | undefined>(undefined);
  const [isAppLocked, setIsAppLocked] = useState(() => {
    if (typeof window === 'undefined') return false;
    const isEnabled = localStorage.getItem('finTracker_app_lock_enabled') === 'true';
    const isUnlocked = sessionStorage.getItem('finTracker_is_unlocked') === 'true';
    return isEnabled && !isUnlocked;
  });

  // Consecutive Daily Logging Streak
  const loggingStreak = React.useMemo(() => {
    const all = data?.allExpenses || data?.recentExpenses || [];
    if (!all || all.length === 0) return 0;
    const datesSet = new Set(all.map(e => e.expenseDate));
    let streak = 0;
    const curr = new Date();
    const todayStr = curr.toISOString().split('T')[0];
    const yestDate = new Date(Date.now() - 86400000);
    const yestStr = yestDate.toISOString().split('T')[0];

    let checkDate = datesSet.has(todayStr) ? curr : (datesSet.has(yestStr) ? yestDate : null);
    while (checkDate) {
      const dateStr = checkDate.toISOString().split('T')[0];
      if (datesSet.has(dateStr)) {
        streak++;
        checkDate = new Date(checkDate.getTime() - 86400000);
      } else {
        break;
      }
    }
    return streak;
  }, [data?.allExpenses, data?.recentExpenses]);
  const [isEmailConfigOpen, setIsEmailConfigOpen] = useState(false);
  const [isCreditMoneyOpen, setIsCreditMoneyOpen] = useState(false);
  const [creditBankId, setCreditBankId] = useState<number | undefined>(undefined);
  const [isBankActionOpen, setIsBankActionOpen] = useState(false);
  const [bankActionTab, setBankActionTab] = useState<'transfer' | 'credit' | 'reconcile' | 'history' | 'add'>('transfer');
  const [bankActionBankId, setBankActionBankId] = useState<number | undefined>(undefined);

  // iOS Add to Home Screen PWA prompt banner state
  const [showIosPwaBanner, setShowIosPwaBanner] = useState(() => {
    if (typeof window === 'undefined') return false;
    const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
    const isStandalone = (window.navigator as any).standalone || window.matchMedia('(display-mode: standalone)').matches;
    const isDismissed = localStorage.getItem('fintracker_pwa_dismissed');
    return isIos && !isStandalone && !isDismissed;
  });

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
    // Only show full-screen skeleton if there is NO cached data at all!
    if (isInitial && !dataRef.current) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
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
        setCachedDashboard(res);
      } else {
        throw new Error('Received empty dashboard payload from server');
      }
      setOfflineCount(getOfflineQueue().length);
    } catch (err: any) {
      console.error('Failed to load dashboard data:', err);
      const isAuthErr = err.message?.includes('expired') || err.message?.includes('sign in') || err.message?.includes('401') || err.message?.includes('Authentication');
      if (isAuthErr) {
        setToken(null);
        localStorage.removeItem('token');
        setIsAuthOpen(true);
      }
      if (!dataRef.current) {
        setErrorMessage(err.message || 'Could not connect to API server.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Complete application hard refresh (for Mobile PWA / browser)
  const handleFullAppRefresh = async () => {
    haptics.medium();
    setRefreshing(true);
    try {
      if (navigator.onLine) {
        await api.flushOffline();
      }
    } catch (e) {}
    window.location.reload();
  };

  useEffect(() => {
    const handleUnauthorized = () => {
      setToken(null);
      localStorage.removeItem('token');
      setIsAuthOpen(true);
    };
    window.addEventListener('auth:unauthorized', handleUnauthorized);

    const storedToken = localStorage.getItem('token');
    if (storedToken) {
      setToken(storedToken);
      loadData(!dataRef.current);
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

    // Auto-refresh when app regains visibility, window focus, or restores from BFCache (prevents stale instance)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && localStorage.getItem('token')) {
        loadData(false);
      }
    };
    const handleFocus = () => {
      if (localStorage.getItem('token')) {
        loadData(false);
      }
    };
    const handlePageShow = () => {
      if (localStorage.getItem('token')) {
        loadData(false);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('pageshow', handlePageShow);

    return () => {
      window.removeEventListener('auth:unauthorized', handleUnauthorized);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, [loadData]);

  // Handle Quick Add Expense
  const handleQuickAdd = async (dto: CreateExpenseDTO): Promise<boolean> => {
    try {
      const result = await api.createExpense(dto);
      if (result.offline) {
        alert('You are offline. Your expense has been saved locally and will sync when internet is connected.');
      }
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

  // Handle Delete Expense (Native iOS Confirmation & 0ms Optimistic UI)
  const [expenseToDelete, setExpenseToDelete] = useState<Expense | null>(null);
  const [isDeletingExpense, setIsDeletingExpense] = useState(false);

  const handleDeleteExpense = async (id: number) => {
    const all = data?.allExpenses || data?.recentExpenses || [];
    const exp = all.find(e => e.id === id) || ({ id, amount: 0, description: 'Expense', expenseDate: new Date().toISOString().split('T')[0] } as Expense);
    setExpenseToDelete(exp);
    haptics.light();
  };

  const confirmDeleteExpense = async () => {
    if (!expenseToDelete) return;
    const targetId = expenseToDelete.id;
    const deletedAmount = Number(expenseToDelete.amount || 0);
    const targetBankId = expenseToDelete.bankAccountId;
    const targetDate = expenseToDelete.expenseDate;
    const todayStr = new Date().toISOString().split('T')[0];

    setIsDeletingExpense(true);
    haptics.medium();

    // 1. OPTIMISTIC UPDATE: Instantly remove from local state for 0ms lag
    if (data) {
      const updatedAll = (data.allExpenses || []).filter(e => e.id !== targetId);
      const updatedRecent = (data.recentExpenses || []).filter(e => e.id !== targetId);
      const isToday = targetDate === todayStr;

      const updatedMetrics = { ...data.metrics };
      if (isToday) {
        updatedMetrics.spentToday = Math.max(0, updatedMetrics.spentToday - deletedAmount);
        updatedMetrics.remainingToday = Math.max(0, updatedMetrics.dailyTarget - updatedMetrics.spentToday);
      }
      updatedMetrics.spentThisMonth = Math.max(0, (updatedMetrics.spentThisMonth || 0) - deletedAmount);

      const updatedBankAccounts = (data.bankAccounts || []).map(b => {
        if (targetBankId && b.id === targetBankId) {
          return { ...b, currentBalance: Math.round((Number(b.currentBalance) + deletedAmount) * 100) / 100 };
        }
        return b;
      });

      setData({
        ...data,
        allExpenses: updatedAll,
        recentExpenses: updatedRecent,
        metrics: updatedMetrics,
        bankAccounts: updatedBankAccounts
      });
    }

    try {
      await api.deleteExpense(targetId);
      haptics.success();
      setExpenseToDelete(null);
      setIsDeletingExpense(false);
      // Background sync to verify database state
      await loadData(false);
    } catch (err: any) {
      console.error('Delete expense failed:', err);
      setIsDeletingExpense(false);
      alert(err.message || 'Failed to delete expense');
      await loadData(false); // rollback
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
    localStorage.removeItem(CACHE_KEY);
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
        <Suspense fallback={<div className="spinner-border text-emerald" />}>
          <AuthModal
            isOpen={true}
            dismissible={false}
            onClose={() => {}}
            onAuthSuccess={handleAuthSuccess}
          />
        </Suspense>
      </div>
    );
  }

  // Fast Skeleton placeholder while initial cold load executes
  if (loading && !data) {
    return <DashboardSkeleton />;
  }

  // Offline or Error state (only if no cache available)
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
        onRefresh={handleFullAppRefresh}
        isRefreshing={refreshing}
        isOnline={isOnline}
        offlineCount={offlineCount}
        onOpenProfile={() => setIsProfileOpen(true)}
        onOpenCategories={() => setIsCategoriesOpen(true)}
        onOpenEmailConfig={() => setIsEmailConfigOpen(true)}
        onOpenDocuments={() => setActiveTab('documents')}
        onOpenSubscriptions={() => setIsSubscriptionsOpen(true)}
        onOpenSplitBill={() => setIsSplitBillOpen(true)}
        onLockApp={() => {
          sessionStorage.removeItem('finTracker_is_unlocked');
          localStorage.setItem('finTracker_app_lock_enabled', 'true');
          setIsAppLocked(true);
        }}
      />

      <div className="container-fluid px-3 px-md-4 app-content-body">
        {/* iOS Native App Mode (PWA) Banner */}
        {showIosPwaBanner && (
          <div
            className="glass-card p-2.5 mb-3 rounded-4 d-flex align-items-center justify-content-between gap-2 shadow-lg"
            style={{
              background: 'linear-gradient(135deg, rgba(14, 165, 233, 0.22) 0%, rgba(15, 23, 42, 0.95) 100%)',
              border: '1px solid rgba(56, 189, 248, 0.4)',
              boxShadow: '0 4px 20px rgba(0, 0, 0, 0.5)'
            }}
          >
            <div className="d-flex align-items-center gap-2">
              <div
                className="rounded-3 d-flex align-items-center justify-content-center text-white flex-shrink-0"
                style={{ width: '32px', height: '32px', background: '#0ea5e9' }}
              >
                <Smartphone size={16} />
              </div>
              <div>
                <span className="text-white fw-bold fs-8 d-block">Install FinTracker on iPhone</span>
                <span className="text-dim fs-8" style={{ fontSize: '11px' }}>
                  Tap Share <strong className="text-white">⎋</strong> in Safari, then tap <strong className="text-white">'Add to Home Screen'</strong> for a full-screen native experience.
                </span>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-sm btn-link text-dim p-1 flex-shrink-0"
              onClick={() => {
                setShowIosPwaBanner(false);
                localStorage.setItem('fintracker_pwa_dismissed', 'true');
              }}
              aria-label="Dismiss banner"
            >
              <X size={16} />
            </button>
          </div>
        )}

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

        {/* TAB 1: DASHBOARD VIEW (Instant Load) */}
        {activeTab === 'dashboard' && (
          <div>
            {/* Dynamic Emotional Vibe Banner */}
            <ErrorBoundary fallbackTitle="Could not load vibe banner">
              <EmotionalVibeBanner metrics={data.metrics} />
            </ErrorBoundary>

            {/* Financial Health Score & 4 Pillars */}
            <ErrorBoundary fallbackTitle="Could not load financial health score">
              <FinancialHealthScoreCard
                metrics={data.metrics}
                loans={data.loans || []}
                bankAccounts={data.bankAccounts || []}
              />
            </ErrorBoundary>

            {/* Upcoming Fixed Bills & Subscriptions Reminder */}
            <ErrorBoundary fallbackTitle="Could not load upcoming bills">
              <UpcomingBillsBanner
                bankAccounts={data.bankAccounts || []}
                onOpenSubscriptions={() => setIsSubscriptionsOpen(true)}
                onLogExpense={async (exp) => {
                  return await handleQuickAdd({
                    amount: exp.amount,
                    description: exp.description,
                    categoryId: exp.categoryId,
                    paymentMethodId: 1,
                    bankAccountId: exp.bankAccountId,
                    expenseDate: exp.expenseDate
                  });
                }}
              />
            </ErrorBoundary>

            {/* Category Budget Watch & Warning Banner */}
            <ErrorBoundary fallbackTitle="Could not load category budget watch">
              <CategoryBudgetAlertBanner
                categoryDistribution={data.categoryDistribution || []}
                categories={data.categories || []}
                monthlyIncome={data.user.monthlyIncome || data.metrics.monthlyIncome || 0}
              />
            </ErrorBoundary>

            {/* Evening 9 PM Review Banner & Streak */}
            {new Date().getHours() >= 20 && (
              <div
                className="p-2.5 mb-3 rounded-4 d-flex flex-wrap align-items-center justify-content-between gap-2 shadow-sm animate-fadeIn"
                style={{
                  background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.16) 0%, rgba(15, 23, 42, 0.8) 100%)',
                  border: '1px solid rgba(129, 140, 248, 0.35)'
                }}
              >
                <div className="d-flex align-items-center gap-2">
                  <span className="fs-5">🌙</span>
                  <div>
                    <div className="d-flex align-items-center gap-1.5 flex-wrap">
                      <span className="text-white fw-bold fs-8">Evening 9 PM Daily Check-in</span>
                      {loggingStreak > 0 && (
                        <span className="badge-soft badge-soft-warning py-0 px-1.5 fs-8 fw-bold">
                          🔥 {loggingStreak} Day Streak
                        </span>
                      )}
                    </div>
                    <span className="text-dim fs-9">
                      Today's Spend: <strong className="text-white">{formatINR(data.metrics.spentToday)}</strong> / {formatINR(data.metrics.dailyTarget)}. All expenses recorded for today?
                    </span>
                  </div>
                </div>

                <div className="d-flex align-items-center gap-1.5 flex-shrink-0">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-success py-1 px-2.5 fs-8 rounded-3 d-flex align-items-center gap-1"
                    onClick={() => {
                      const todayStr = new Date().toISOString().split('T')[0];
                      const todaySpends = (data.allExpenses || data.recentExpenses || []).filter(e => e.expenseDate === todayStr);
                      shareDailySummaryToWhatsApp(todaySpends, data.metrics, (data.bankAccounts || []).reduce((s, a) => s + Number(a.currentBalance || 0), 0));
                    }}
                    title="Share daily digest to WhatsApp"
                  >
                    <Share2 size={12} />
                    <span>WhatsApp</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary py-1 px-2.5 fs-8 rounded-3 fw-bold d-flex align-items-center gap-1"
                    onClick={() => setIsQuickAddOpen(true)}
                  >
                    <Plus size={12} />
                    <span>+ Log Spend</span>
                  </button>
                </div>
              </div>
            )}

            {/* Smart Spend Leakage & Micro-Habit Detector */}
            <ErrorBoundary fallbackTitle="Could not load spend insights">
              <SpendLeakageInsights
                expenses={data.allExpenses || data.recentExpenses || []}
                metrics={data.metrics}
              />
            </ErrorBoundary>

            {/* Core Metric Grid */}
            <ErrorBoundary fallbackTitle="Could not load metrics grid">
              <MetricsGrid
                metrics={data.metrics}
                bankAccounts={data.bankAccounts}
                onUpdateIncome={handleUpdateIncome}
                onOpenBudgetConfig={() => setIsBudgetConfigOpen(true)}
                onOpenPaydayAllocation={() => setIsPaydayModalOpen(true)}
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
              />
            </ErrorBoundary>

            {/* Recent Expenses List with Quick Edit / Delete */}
            <div className="glass-card p-3 p-md-4 mb-5">
              {(() => {
                const allLedger = data.allExpenses || data.recentExpenses || [];
                const displayedExpenses = showAllDashboardExpenses ? allLedger : (data.recentExpenses || []);
                return (
                  <>
                    <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                      <div className="d-flex align-items-center gap-2 flex-wrap">
                        <h6 className="text-white fw-bold mb-0">Expense Ledger</h6>
                        <span className="badge-soft badge-soft-info py-0 px-2 fw-semibold fs-8">
                          {displayedExpenses.length} of {allLedger.length} records
                        </span>
                        {allLedger.length > 15 && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary py-0.5 px-2 fs-9 rounded-pill text-light"
                            onClick={() => setShowAllDashboardExpenses(!showAllDashboardExpenses)}
                          >
                            {showAllDashboardExpenses ? 'Show Top 15' : `Show All (${allLedger.length})`}
                          </button>
                        )}
                      </div>

                      {/* Action Pill Strip (Smooth Horizontal Swipe on Mobile) */}
                      <div className="mobile-action-strip d-flex align-items-center gap-1.5 flex-nowrap overflow-x-auto no-scrollbar pb-1">
                        {/* 1-Click WhatsApp Daily Digest */}
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-success rounded-4 px-2.5 py-1 fs-8 fw-semibold d-flex align-items-center gap-1.5 text-nowrap flex-shrink-0"
                          onClick={() => {
                            const todayStr = new Date().toISOString().split('T')[0];
                            const todayExpenses = (allLedger || []).filter(e => e.expenseDate === todayStr);
                            const totalLiquid = (data.bankAccounts || []).reduce((s, a) => s + Number(a.currentBalance || 0), 0);
                            shareDailySummaryToWhatsApp(todayExpenses, data.metrics, totalLiquid);
                            haptics.light();
                          }}
                          title="Share today's spending summary directly to WhatsApp"
                        >
                          <Share2 size={13} className="text-emerald flex-shrink-0" />
                          <span>WhatsApp</span>
                        </button>

                        {/* 1-Click Executive Monthly Financial Statement PDF */}
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-info rounded-4 px-2.5 py-1 fs-8 fw-semibold d-flex align-items-center gap-1.5 text-nowrap flex-shrink-0"
                          onClick={async () => {
                            haptics.light();
                            try {
                              await exportMonthlyFinancialDigestPDF({
                                user: data.user,
                                metrics: data.metrics,
                                bankAccounts: data.bankAccounts || [],
                                categoryDistribution: data.categoryDistribution || [],
                                expenses: allLedger,
                                loans: data.loans || []
                              });
                              haptics.success();
                            } catch (e) {
                              alert('Failed to generate PDF digest');
                            }
                          }}
                          title="Download executive monthly financial statement PDF"
                        >
                          <FileText size={13} className="text-info flex-shrink-0" />
                          <span>PDF Digest</span>
                        </button>

                        {/* 1-Click Complete JSON Backup */}
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary rounded-4 px-2.5 py-1 fs-8 d-flex align-items-center gap-1 text-light text-nowrap flex-shrink-0"
                          onClick={() => {
                            downloadJsonBackup({
                              user: data.user,
                              expenses: allLedger,
                              categories: data.categories || [],
                              bankAccounts: data.bankAccounts || [],
                              loans: data.loans || []
                            });
                            haptics.success();
                          }}
                          title="Download complete JSON data backup"
                        >
                          <Download size={13} className="flex-shrink-0" />
                          <span>Backup</span>
                        </button>

                        <button
                          type="button"
                          className="btn btn-sm btn-link text-dim text-hover-white p-0 fs-8 d-flex align-items-center gap-1 text-nowrap flex-shrink-0 ms-1"
                          onClick={() => setActiveTab('expenses')}
                        >
                          Full Ledger ({allLedger.length}) <ArrowRight size={13} className="flex-shrink-0" />
                        </button>
                      </div>
                    </div>

                    {/* Mobile Card List View with Interactive Tap Polish */}
                    <div className="d-md-none d-flex flex-column gap-2">
                      {displayedExpenses.length > 0 ? (
                        displayedExpenses.map(exp => (
                          <div
                            key={exp.id}
                            className="p-2.5 rounded-3 d-flex align-items-center justify-content-between glass-card-interactive"
                            style={{
                              background: 'rgba(255, 255, 255, 0.035)',
                              border: '1px solid rgba(255, 255, 255, 0.08)'
                            }}
                          >
                            <div className="d-flex align-items-center gap-2.5 min-w-0">
                              <div
                                className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0"
                                style={{
                                  width: '38px',
                                  height: '38px',
                                  background: 'rgba(255, 255, 255, 0.06)',
                                  fontSize: '18px'
                                }}
                              >
                                {exp.categoryIcon || '📦'}
                              </div>
                              <div className="min-w-0">
                                <span className="text-white fw-semibold fs-7 d-block text-truncate">
                                  {exp.description || exp.categoryName || 'Expense'}
                                </span>
                                <div className="d-flex align-items-center gap-1.5 flex-wrap text-dim fs-8">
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

                            <div className="d-flex align-items-center gap-2 flex-shrink-0 ms-2">
                              <span className="mono-font fw-bold text-white fs-7">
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
                        ))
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
                          {displayedExpenses.length > 0 ? (
                            displayedExpenses.map(exp => (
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
                  </>
                );
              })()}
            </div>
          </div>
        )}

        {/* TAB 2: EXPENSES & FULL LEDGER (Lazy Loaded) */}
        {activeTab === 'expenses' && (
          <ErrorBoundary fallbackTitle="Could not load transaction history">
            <Suspense fallback={<TabLoadingFallback />}>
              <TransactionHistoryView
                expenses={data.allExpenses || data.recentExpenses || []}
                categories={data.categories || []}
                paymentMethods={data.paymentMethods || []}
                bankAccounts={data.bankAccounts || []}
                metrics={data.metrics}
                onDelete={handleDeleteExpense}
                onEdit={(exp) => {
                  setEditingExpense(exp);
                  setIsQuickAddOpen(true);
                }}
                onRefresh={() => loadData(false)}
              />
            </Suspense>
          </ErrorBoundary>
        )}

        {/* TAB 3: LOANS & DEBT TRACKER MODULE (Lazy Loaded) */}
        {activeTab === 'debts' && (
          <ErrorBoundary fallbackTitle="Could not load loan tracker">
            <Suspense fallback={<TabLoadingFallback />}>
              <LoanListView
                loans={data.loans || []}
                bankAccounts={data.bankAccounts}
                loanCategories={data.loanCategories}
                monthlyIncome={data.user?.monthlyIncome}
                onOpenCategoryManager={() => setIsCategoriesOpen(true)}
                onRefresh={() => loadData(false)}
              />
            </Suspense>
          </ErrorBoundary>
        )}

        {/* TAB 4: ANALYTICS & REPORTS (Lazy Loaded) */}
        {activeTab === 'analytics' && (
          <ErrorBoundary fallbackTitle="Could not load financial analytics">
            <Suspense fallback={<TabLoadingFallback />}>
              <AnalyticsView
                metrics={data.metrics}
                loans={data.loans || []}
                bankAccounts={data.bankAccounts}
                dailySpendingHistory={data.dailySpendingHistory || []}
                categoryDistribution={data.categoryDistribution || []}
                allExpenses={data.allExpenses || data.recentExpenses || []}
                user={data.user}
              />
            </Suspense>
          </ErrorBoundary>
        )}

        {/* TAB 5: MY DOCUMENTS & SECURE VAULT (Lazy Loaded) */}
        {activeTab === 'documents' && (
          <ErrorBoundary fallbackTitle="Could not load document vault">
            <Suspense fallback={<TabLoadingFallback />}>
              <DocumentsView />
            </Suspense>
          </ErrorBoundary>
        )}
      </div>

      {/* Floating Action Button (+) - Desktop only */}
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

      {/* Lazy Modals: Conditionally mounted only when active to save memory & network */}
      {isQuickAddOpen && (
        <Suspense fallback={null}>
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
            onOpenSplitBill={(amt) => {
              setSplitBillAmount(amt);
              setIsSplitBillOpen(true);
            }}
            onOpenSubscriptions={() => setIsSubscriptionsOpen(true)}
          />
        </Suspense>
      )}

      {isCategoriesOpen && (
        <Suspense fallback={null}>
          <CategoryManageModal
            isOpen={isCategoriesOpen}
            onClose={() => setIsCategoriesOpen(false)}
            categories={data.categories || []}
            loanCategories={data.loanCategories || []}
            onRefresh={() => loadData(false)}
          />
        </Suspense>
      )}

      {isProfileOpen && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}

      {isBudgetConfigOpen && (
        <Suspense fallback={null}>
          <BudgetConfigModal
            isOpen={isBudgetConfigOpen}
            onClose={() => setIsBudgetConfigOpen(false)}
            user={data.user}
            metrics={data.metrics}
            onSave={handleUpdateBudgetConfig}
          />
        </Suspense>
      )}

      {isEmailConfigOpen && (
        <Suspense fallback={null}>
          <EmailConfigModal
            isOpen={isEmailConfigOpen}
            onClose={() => setIsEmailConfigOpen(false)}
            user={data.user}
          />
        </Suspense>
      )}

      {isCreditMoneyOpen && (
        <Suspense fallback={null}>
          <CreditMoneyModal
            isOpen={isCreditMoneyOpen}
            onClose={() => setIsCreditMoneyOpen(false)}
            bankAccounts={data.bankAccounts}
            defaultBankId={creditBankId}
            onSuccess={() => loadData(false)}
          />
        </Suspense>
      )}

      {isBankActionOpen && (
        <Suspense fallback={null}>
          <BankActionModal
            isOpen={isBankActionOpen}
            onClose={() => setIsBankActionOpen(false)}
            bankAccounts={data.bankAccounts}
            initialTab={bankActionTab}
            defaultBankId={bankActionBankId}
            onSuccess={() => loadData(false)}
          />
        </Suspense>
      )}

      {isAuthOpen && (
        <Suspense fallback={null}>
          <AuthModal
            isOpen={isAuthOpen}
            onClose={() => setIsAuthOpen(false)}
            onAuthSuccess={handleAuthSuccess}
            dismissible={Boolean(token)}
          />
        </Suspense>
      )}

      {isPaydayModalOpen && (
        <PaydayAllocationModal
          isOpen={isPaydayModalOpen}
          onClose={() => setIsPaydayModalOpen(false)}
          metrics={data.metrics}
          bankAccounts={data.bankAccounts || []}
          onSuccess={async () => { await loadData(false); }}
        />
      )}

      {isSubscriptionsOpen && (
        <Suspense fallback={null}>
          <SubscriptionsModal
            isOpen={isSubscriptionsOpen}
            onClose={() => setIsSubscriptionsOpen(false)}
            bankAccounts={data.bankAccounts || []}
            categories={data.categories || []}
            onLogExpense={async (exp) => {
              return await handleQuickAdd({
                amount: exp.amount,
                description: exp.description,
                categoryId: exp.categoryId,
                paymentMethodId: 1,
                bankAccountId: exp.bankAccountId,
                expenseDate: exp.expenseDate
              });
            }}
          />
        </Suspense>
      )}

      {isSplitBillOpen && (
        <Suspense fallback={null}>
          <SplitBillModal
            isOpen={isSplitBillOpen}
            onClose={() => {
              setIsSplitBillOpen(false);
              setSplitBillAmount(undefined);
            }}
            initialAmount={splitBillAmount}
            bankAccounts={data.bankAccounts || []}
            categories={data.categories || []}
            onLogExpense={async (exp) => {
              return await handleQuickAdd({
                amount: exp.amount,
                description: exp.description,
                categoryId: exp.categoryId,
                paymentMethodId: 1,
                bankAccountId: exp.bankAccountId,
                expenseDate: exp.expenseDate
              });
            }}
          />
        </Suspense>
      )}

      {isAppLocked && (
        <AppLockModal
          onUnlock={() => setIsAppLocked(false)}
        />
      )}

      {expenseToDelete && (
        <DeleteConfirmModal
          isOpen={Boolean(expenseToDelete)}
          onClose={() => setExpenseToDelete(null)}
          onConfirm={confirmDeleteExpense}
          title="Delete Transaction"
          description={`Delete this expense permanently? This will restore ${formatINR(expenseToDelete.amount)} back to ${expenseToDelete.bankName || 'your bank account'}.`}
          details={[
            { label: 'Description', value: expenseToDelete.description || expenseToDelete.categoryName || 'Expense' },
            { label: 'Amount', value: formatINR(expenseToDelete.amount), isAmount: true },
            { label: 'Category', value: `${expenseToDelete.categoryIcon || '📦'} ${expenseToDelete.categoryName || 'Category'}` },
            { label: 'Date', value: formatDateIndian(expenseToDelete.expenseDate) },
            ...(expenseToDelete.bankName ? [{ label: 'Refund To', value: expenseToDelete.bankName }] : [])
          ]}
          isDeleting={isDeletingExpense}
        />
      )}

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
