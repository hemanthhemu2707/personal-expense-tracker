import React, { useState, useEffect, useCallback, useRef, useMemo, Suspense, lazy } from 'react';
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
import { PRIMITIVES, SEMANTIC_THEMES, SemanticTheme } from './theme/tokens';
import { BentoDashboardView } from './components/Dashboard/BentoDashboardView';
import { AppearanceSettingsView } from './components/Settings/AppearanceSettingsView';
import {
  getSavedBranding,
  applyBrandingToDOM,
  AppBrandingConfig,
} from './services/brandingService';
import {
  startNotificationScheduler,
  stopNotificationScheduler,
  registerServiceWorkerAndSyncPush,
} from './services/notificationService';
import { NotificationToast } from './components/Notifications/NotificationToast';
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
import { SplashScreen } from './components/Common/SplashScreen';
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
  X,
  ChevronUp,
  Sun,
  Moon,
  Sparkles,
  Layers,
  Code2,
  Cpu,
  Palette,
  Check,
  Copy,
  SlidersHorizontal,
  Home,
  BarChart3,
  Settings as SettingsIcon,
  Maximize2,
  Minimize2,
  Eye,
  EyeOff,
  Users,
  Repeat,
  Shield,
  LogOut,
  Lock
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
const FastVoiceLoggerModal = lazy(() => import('./components/FastEntry/FastVoiceLoggerModal').then(m => ({ default: m.FastVoiceLoggerModal })));
const SavingsGoalsModal = lazy(() => import('./components/Goals/SavingsGoalsModal').then(m => ({ default: m.SavingsGoalsModal })));
const BillRadarModal = lazy(() => import('./components/Subscriptions/BillRadarModal').then(m => ({ default: m.BillRadarModal })));
const ReceiptScannerModal = lazy(() => import('./components/Receipts/ReceiptScannerModal').then(m => ({ default: m.ReceiptScannerModal })));
const InfographicShareModal = lazy(() => import('./components/Share/InfographicShareModal').then(m => ({ default: m.InfographicShareModal })));
const PhonePeSuccessModal = lazy(() => import('./components/Common/PhonePeSuccessModal').then(m => ({ default: m.PhonePeSuccessModal })));
import { PwaInstallBanner } from './components/Common/PwaInstallBanner';
import type { PhonePeReceiptData } from './components/Common/PhonePeSuccessModal';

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
  <div className="d-flex flex-column gap-3 py-2">
    <div className="skeleton-shimmer" style={{ height: '78px', width: '100%' }} />
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
      <div className="skeleton-shimmer" style={{ height: '92px' }} />
      <div className="skeleton-shimmer" style={{ height: '92px' }} />
    </div>
    <div className="skeleton-shimmer" style={{ height: '160px', width: '100%' }} />
    <div className="skeleton-shimmer" style={{ height: '120px', width: '100%' }} />
  </div>
);

export const App: React.FC = () => {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('token'));
  
  // Instant SWR state initialization from local cache: 0ms first render!
  const [data, setData] = useState<DashboardPayload | null>(() => getCachedDashboard());
  const dataRef = useRef<DashboardPayload | null>(data);
  dataRef.current = data;

  // Animated Splash Screen ("Track Expense") state for initial cold open
  const [showSplash, setShowSplash] = useState(true);

  const [loading, setLoading] = useState<boolean>(() => !getCachedDashboard() && Boolean(localStorage.getItem('token')));
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'expenses' | 'debts' | 'analytics' | 'documents' | 'settings'>('dashboard');
  const [showAllDashboardExpenses, setShowAllDashboardExpenses] = useState(false);

  // 3-Tier Design System State (PhonePe Purple / Slate / Light)
  const [themePreference, setThemePreferenceState] = useState<string>(() => {
    return localStorage.getItem('fintracker_theme') || localStorage.getItem('fintracker_theme_pref') || 'phonepe';
  });

  const resolvedThemeName = useMemo<'phonepe' | 'light' | 'dark'>(() => {
    if (themePreference === 'phonepe') return 'phonepe';
    if (themePreference === 'light') return 'light';
    if (themePreference === 'dark') return 'dark';
    if (themePreference === 'system') {
      return typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'phonepe' : 'light';
    }
    return 'phonepe';
  }, [themePreference]);

  const setThemePreference = useCallback((pref: string) => {
    setThemePreferenceState(pref);
    const resolved =
      pref === 'system'
        ? (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'phonepe' : 'light')
        : (pref as 'phonepe' | 'light' | 'dark');
    localStorage.setItem('fintracker_theme', resolved);
    localStorage.setItem('fintracker_theme_pref', pref);
    document.documentElement.setAttribute('data-theme', resolved);
  }, []);

  const handleToggleTheme = useCallback(() => {
    haptics.light();
    const nextTheme: 'phonepe' | 'light' | 'dark' =
      resolvedThemeName === 'phonepe'
        ? 'light'
        : resolvedThemeName === 'light'
        ? 'dark'
        : 'phonepe';
    setThemePreference(nextTheme);
  }, [resolvedThemeName, setThemePreference]);

  const theme = SEMANTIC_THEMES[resolvedThemeName] || SEMANTIC_THEMES.phonepe;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', resolvedThemeName);
    localStorage.setItem('fintracker_theme', resolvedThemeName);
    localStorage.setItem('fintracker_theme_pref', themePreference);
  }, [resolvedThemeName, themePreference]);

  // Dynamic App Identity & Custom Branding State (Configurable from Settings)
  const [branding, setBranding] = useState<AppBrandingConfig>(() => getSavedBranding());

  useEffect(() => {
    // Initial DOM synchronization (title, favicon, apple-touch-icon)
    applyBrandingToDOM(branding);

    const handleBrandingChange = (e: any) => {
      const cfg = e.detail as AppBrandingConfig;
      setBranding(cfg);
      applyBrandingToDOM(cfg);
    };
    window.addEventListener('fintracker_branding_changed', handleBrandingChange);
    return () => window.removeEventListener('fintracker_branding_changed', handleBrandingChange);
  }, []);

  // Background Push & In-App Notification Scheduler (Configurable intervals: 5m, 10m, etc.)
  useEffect(() => {
    startNotificationScheduler(
      () => dataRef.current?.metrics,
      () => branding.name
    );
    return () => {
      stopNotificationScheduler();
    };
  }, [branding.name]);

  // Floating "Move to Top" state & scroll monitoring
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const elScroll = scrollContainerRef.current ? scrollContainerRef.current.scrollTop : 0;
      const winScroll = window.scrollY || document.documentElement.scrollTop || 0;
      setShowScrollTop(elScroll > 160 || winScroll > 160);
    };

    const container = scrollContainerRef.current;
    if (container) {
      container.addEventListener('scroll', handleScroll, { passive: true });
    }
    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      if (container) container.removeEventListener('scroll', handleScroll);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const handleScrollToTop = () => {
    haptics.light();
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const [toastMessage, setToastMessage] = useState<string | null>(null);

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
  const [isVoiceLoggerOpen, setIsVoiceLoggerOpen] = useState(false);
  const [isSavingsGoalsOpen, setIsSavingsGoalsOpen] = useState(false);
  const [isBillRadarOpen, setIsBillRadarOpen] = useState(false);
  const [isReceiptScannerOpen, setIsReceiptScannerOpen] = useState(false);
  const [isInfographicShareOpen, setIsInfographicShareOpen] = useState(false);
  const [analyticsSection, setAnalyticsSection] = useState<'trace' | 'charts'>('trace');
  const [phonePeReceipt, setPhonePeReceipt] = useState<PhonePeReceiptData | null>(null);
  const [isAppLocked, setIsAppLocked] = useState(() => {
    if (typeof window === 'undefined') return false;
    const isEnabled = localStorage.getItem('finTracker_app_lock_enabled') === 'true';
    const isUnlocked = sessionStorage.getItem('finTracker_is_unlocked') === 'true';
    return isEnabled && !isUnlocked;
  });

  // Privacy Mode (Mask Balances & Sensitive Figures)
  const [isPrivacyMode, setIsPrivacyMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('fintracker_privacy_mode') === 'true';
    } catch {
      return false;
    }
  });

  const togglePrivacyMode = () => {
    setIsPrivacyMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('fintracker_privacy_mode', String(next));
      } catch {}
      return next;
    });
  };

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

  // Check if any modal / overlay is currently active to prevent button collision
  const isAnyModalOpen = isQuickAddOpen || isAuthOpen || isProfileOpen || isCategoriesOpen ||
    isBudgetConfigOpen || isPaydayModalOpen || isSubscriptionsOpen || isSplitBillOpen ||
    isVoiceLoggerOpen || isSavingsGoalsOpen || isBillRadarOpen || isReceiptScannerOpen ||
    isInfographicShareOpen || isEmailConfigOpen || isCreditMoneyOpen ||
    isBankActionOpen || isAppLocked;

  // Reset scroll position to top whenever active tab changes
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
    window.scrollTo(0, 0);
  }, [activeTab]);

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

  // Register active PWA Service Worker for lock-screen Web Push notifications
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then(() => {
          // If notifications are enabled, ensure push subscription is synced with server
          const notifCfg = JSON.parse(localStorage.getItem('fintracker_notifications_config_v2') || '{}');
          if (notifCfg.enabled && Notification.permission === 'granted') {
            registerServiceWorkerAndSyncPush(branding.name).catch(() => {});
          }
        })
        .catch((err) => {
          console.warn('ServiceWorker registration error:', err);
        });
    }
  }, [branding.name]);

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

      // Trigger PhonePe payment success modal & audio feedback
      const cat = data?.categories?.find(c => c.id === dto.categoryId);
      const bank = data?.bankAccounts?.find(b => b.id === dto.bankAccountId);
      setPhonePeReceipt({
        amount: dto.amount,
        description: dto.description || cat?.name || 'Expense Payment',
        categoryName: cat?.name,
        categoryIcon: cat?.icon,
        bankName: bank?.bankName || (bank as any)?.name || 'Primary Bank Account',
        date: dto.expenseDate,
      });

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

      // Trigger PhonePe update success receipt
      const cat = data?.categories?.find(c => c.id === dto.categoryId);
      const bank = data?.bankAccounts?.find(b => b.id === dto.bankAccountId);
      setPhonePeReceipt({
        amount: dto.amount,
        description: dto.description || cat?.name || 'Expense Modified',
        categoryName: cat?.name,
        categoryIcon: cat?.icon,
        bankName: bank?.bankName || (bank as any)?.name || 'Primary Bank Account',
        date: dto.expenseDate,
        actionType: 'update',
        title: 'Updated Successfully',
      });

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

      // Trigger PhonePe deletion & refund receipt
      setPhonePeReceipt({
        amount: deletedAmount,
        description: expenseToDelete.description || expenseToDelete.categoryName || 'Expense Record',
        bankName: expenseToDelete.bankName || 'Primary Bank Account',
        date: targetDate,
        actionType: 'delete',
        title: 'Deleted & Refunded',
      });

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

  // 1. Initial Animated Splash Screen ("Track Expense")
  if (showSplash) {
    return (
      <SplashScreen
        appName="Track Expense"
        durationMs={1350}
        onFinish={() => setShowSplash(false)}
      />
    );
  }

  // 2. If unauthenticated, present the clean Sign-In Screen directly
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

  // 3. Security Lock Screen Guard (Directly after splash - ZERO skeleton flash!)
  if (isAppLocked) {
    return (
      <AppLockModal
        onUnlock={() => setIsAppLocked(false)}
        onLogout={() => {
          setIsAppLocked(false);
          sessionStorage.removeItem('finTracker_is_unlocked');
          handleLogout();
        }}
      />
    );
  }

  // 4. Fast Skeleton placeholder while initial cold load executes (only if unlocked & no cache)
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
    <div
      className="min-vh-100 d-flex flex-column"
      style={{
        backgroundColor: theme.bgCanvas,
        color: theme.textPrimary,
        fontFamily: 'var(--ios-font)',
      }}
    >
      {/* UNIFIED FINTECH RESPONSIVE APPLICATION LAYOUT */}
      <div className="fin-app-layout min-vh-100 d-flex w-100">
        {/* DESKTOP SIDEBAR NAVIGATION (Visible on >= 1024px: d-none d-lg-flex) */}
        <aside
          className="fin-desktop-sidebar d-none d-lg-flex"
          style={{
            backgroundColor: theme.bgCanvas,
            borderColor: theme.borderHairline,
          }}
        >
          <div className="d-flex flex-column gap-4">
            {/* Brand Logo & Title */}
            <div className="d-flex align-items-center gap-2.5 px-2">
              <div
                className="rounded-3 d-flex align-items-center justify-content-center text-white fw-bold shadow-sm"
                style={{
                  width: '38px',
                  height: '38px',
                  minWidth: '38px',
                  background: branding.gradient,
                  fontSize: '18px',
                }}
              >
                {branding.symbol}
              </div>
              <div className="min-w-0">
                <div className="d-flex align-items-center gap-1.5">
                  <h1 className="fs-6 fw-bold mb-0 truncate" style={{ color: theme.textPrimary, letterSpacing: '-0.02em' }}>
                    {branding.name}
                  </h1>
                </div>
                <span
                  className="badge-soft badge-soft-success py-0 px-1.5 fw-semibold"
                  style={{ fontSize: '10px' }}
                >
                  Fintech Pro
                </span>
              </div>
            </div>

            {/* Primary Action Button: + Add Expense */}
            <button
              type="button"
              onClick={() => {
                haptics.medium();
                setEditingExpense(null);
                setIsQuickAddOpen(true);
              }}
              className="fin-btn-primary w-100"
              title="Add New Transaction"
            >
              <Plus size={18} strokeWidth={2.8} />
              <span>Add Expense</span>
            </button>

            {/* Core Navigation Items */}
            <nav className="d-flex flex-column gap-1">
              {[
                { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
                { id: 'expenses', label: 'Ledger & History', icon: ReceiptText },
                { id: 'debts', label: 'Debts & Loans', icon: Landmark },
                { id: 'analytics', label: 'Analytics & Charts', icon: BarChart3 },
                { id: 'documents', label: 'Secure Vault', icon: FolderLock },
                { id: 'settings', label: 'Settings', icon: SettingsIcon },
              ].map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      haptics.light();
                      setActiveTab(item.id as any);
                    }}
                    className={`fin-desktop-sidebar-nav-item ${active ? 'active' : ''}`}
                    style={{
                      backgroundColor: active ? theme.accentSoft : 'transparent',
                      color: active ? theme.accentPrimary : theme.textSecondary,
                    }}
                  >
                    <Icon size={20} strokeWidth={active ? 2.5 : 2} style={{ color: active ? theme.accentPrimary : theme.textMuted }} />
                    <span className="flex-grow-1">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Quick Tools Section */}
            <div className="pt-2 border-top" style={{ borderColor: theme.borderHairline }}>
              <div className="px-2 mb-2 font-label" style={{ color: theme.textMuted }}>
                QUICK TOOLS
              </div>
              <div className="d-flex flex-column gap-1">
                <button
                  type="button"
                  onClick={() => setIsSplitBillOpen(true)}
                  className="fin-desktop-sidebar-nav-item py-2"
                  style={{ color: theme.textSecondary }}
                >
                  <Users size={16} style={{ color: theme.textMuted }} />
                  <span>Split Bill</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsVoiceLoggerOpen(true)}
                  className="fin-desktop-sidebar-nav-item py-2"
                  style={{ color: theme.textSecondary }}
                >
                  <Sparkles size={16} style={{ color: theme.textMuted }} />
                  <span>Voice Entry</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsReceiptScannerOpen(true)}
                  className="fin-desktop-sidebar-nav-item py-2"
                  style={{ color: theme.textSecondary }}
                >
                  <FileText size={16} style={{ color: theme.textMuted }} />
                  <span>Scan Receipt</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsSavingsGoalsOpen(true)}
                  className="fin-desktop-sidebar-nav-item py-2"
                  style={{ color: theme.textSecondary }}
                >
                  <Tag size={16} style={{ color: theme.textMuted }} />
                  <span>Savings Goals</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsBillRadarOpen(true)}
                  className="fin-desktop-sidebar-nav-item py-2"
                  style={{ color: theme.textSecondary }}
                >
                  <Repeat size={16} style={{ color: theme.textMuted }} />
                  <span>Bill Radar</span>
                </button>
              </div>
            </div>
          </div>

          {/* User Profile & App Controls at bottom of Sidebar */}
          <div className="pt-3 border-top d-flex flex-column gap-2" style={{ borderColor: theme.borderHairline }}>
            <div
              className="p-2.5 rounded-3 d-flex align-items-center justify-content-between cursor-pointer"
              style={{ backgroundColor: theme.surfaceSubtle }}
              onClick={() => setIsProfileOpen(true)}
              title="View Account Profile"
            >
              <div className="d-flex align-items-center gap-2 min-w-0">
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold shrink-0"
                  style={{
                    width: '32px',
                    height: '32px',
                    background: branding.gradient,
                    fontSize: '13px',
                  }}
                >
                  {data.user?.name ? data.user.name.charAt(0).toUpperCase() : 'U'}
                </div>
                <div className="min-w-0">
                  <div className="fs-8 fw-bold truncate" style={{ color: theme.textPrimary }}>
                    {data.user?.name || 'My Account'}
                  </div>
                  <div className="fs-9 truncate" style={{ color: theme.textMuted }}>
                    {data.user?.email || 'Logged In'}
                  </div>
                </div>
              </div>
            </div>

            <div className="d-flex align-items-center justify-content-between gap-1 pt-1">
              <button
                type="button"
                onClick={handleToggleTheme}
                className="btn btn-sm d-flex align-items-center gap-1.5 px-2.5 py-1.5 rounded-2 fs-9 fw-semibold cursor-pointer border-0 flex-grow-1"
                style={{
                  backgroundColor: theme.surfaceSubtle,
                  color: theme.textPrimary,
                }}
                title="Toggle Theme"
              >
                {resolvedThemeName === 'phonepe' ? <Sparkles size={13} className="text-purple-400" /> : resolvedThemeName === 'dark' ? <Sun size={13} className="text-amber-400" /> : <Moon size={13} className="text-indigo-400" />}
                <span className="truncate">{resolvedThemeName.toUpperCase()}</span>
              </button>

              <button
                type="button"
                onClick={togglePrivacyMode}
                className="btn btn-sm p-1.5 rounded-2 border-0 cursor-pointer"
                style={{
                  backgroundColor: isPrivacyMode ? theme.accentSoft : theme.surfaceSubtle,
                  color: isPrivacyMode ? theme.accentPrimary : theme.textMuted,
                }}
                title={isPrivacyMode ? 'Privacy Mode Active (Balances Masked)' : 'Enable Privacy Mode'}
              >
                {isPrivacyMode ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>

              <button
                type="button"
                onClick={() => {
                  sessionStorage.removeItem('finTracker_is_unlocked');
                  localStorage.setItem('finTracker_app_lock_enabled', 'true');
                  setIsAppLocked(true);
                }}
                className="btn btn-sm p-1.5 rounded-2 border-0 cursor-pointer text-indigo-400"
                style={{ backgroundColor: theme.surfaceSubtle }}
                title="Lock App with PIN"
              >
                <Lock size={15} />
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="btn btn-sm p-1.5 rounded-2 border-0 cursor-pointer text-rose-500"
                style={{ backgroundColor: theme.surfaceSubtle }}
                title="Sign Out"
              >
                <LogOut size={15} />
              </button>
            </div>
          </div>
        </aside>

        {/* MAIN APPLICATION VIEWPORT */}
        <div className="fin-main-area flex-grow-1 min-w-0 d-flex flex-column" style={{ backgroundColor: theme.bgCanvas }}>
          {/* DESKTOP TOP HEADER (Visible on >= 1024px: d-none d-lg-flex) */}
          <header
            className="fin-desktop-top-header d-none d-lg-flex"
            style={{
              backgroundColor: theme.tabBlurBg,
              borderColor: theme.borderHairline,
            }}
          >
            <div>
              <h2 className="font-page-heading mb-0" style={{ color: theme.textPrimary }}>
                {activeTab === 'dashboard' && 'Financial Overview'}
                {activeTab === 'expenses' && 'Transaction History & Ledger'}
                {activeTab === 'debts' && 'Loans & Debt Freedom'}
                {activeTab === 'analytics' && 'Analytics & Visual Reports'}
                {activeTab === 'documents' && 'Secure Document Vault'}
                {activeTab === 'settings' && 'Appearance & Settings'}
              </h2>
              <p className="font-secondary mb-0" style={{ color: theme.textMuted }}>
                {activeTab === 'dashboard' && `Welcome back, ${data.user?.name || 'User'} • Track daily discipline & net cash flow`}
                {activeTab === 'expenses' && `${(data.allExpenses || data.recentExpenses || []).length} total records • Search, filter, and export`}
                {activeTab === 'debts' && 'Manage borrowed and lent amounts with 1-tap repayment'}
                {activeTab === 'analytics' && 'Deep-dive charts, category breakdowns, and spending velocity'}
                {activeTab === 'documents' && 'Encrypted storage for receipts, invoices, and warranties'}
                {activeTab === 'settings' && 'Personalize themes, notifications, security, and live branding'}
              </p>
            </div>

            {/* Desktop Quick Actions */}
            <div className="d-flex align-items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  haptics.light();
                  setAnalyticsSection('trace');
                  setActiveTab('analytics');
                }}
                className="btn btn-sm d-flex align-items-center gap-1.5 px-3 py-2 rounded-3 fs-8 fw-semibold cursor-pointer border-0"
                style={{
                  backgroundColor: activeTab === 'analytics' ? theme.accentSoft : theme.surfaceSubtle,
                  color: activeTab === 'analytics' ? theme.accentPrimary : theme.textPrimary,
                }}
                title="Date-Wise Trace & ERP Forecast"
              >
                <BarChart3 size={14} className="text-purple-400" />
                <span>Trace &amp; Forecast</span>
              </button>

              <button
                type="button"
                onClick={() => setIsInfographicShareOpen(true)}
                className="btn btn-sm d-flex align-items-center gap-1.5 px-3 py-2 rounded-3 fs-8 fw-semibold cursor-pointer border-0"
                style={{
                  backgroundColor: theme.surfaceSubtle,
                  color: theme.textPrimary,
                }}
                title="Export Infographic Share Card"
              >
                <Share2 size={14} />
                <span>Share Story</span>
              </button>

              <button
                type="button"
                onClick={() => loadData(false)}
                className="btn btn-sm d-flex align-items-center gap-1.5 px-3 py-2 rounded-3 fs-8 fw-semibold cursor-pointer border-0"
                style={{
                  backgroundColor: theme.surfaceSubtle,
                  color: theme.textPrimary,
                }}
                title="Refresh Live Data"
              >
                <RefreshCw size={14} className={refreshing ? 'animate-spin text-purple-400' : ''} />
                <span>Sync</span>
              </button>

              <button
                type="button"
                onClick={() => setIsProfileOpen(true)}
                className="btn btn-sm d-flex align-items-center gap-2 p-1 pe-2.5 rounded-pill border-0 cursor-pointer"
                style={{ backgroundColor: theme.surfaceSubtle }}
              >
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold"
                  style={{
                    width: '28px',
                    height: '28px',
                    background: branding.gradient,
                    fontSize: '12px',
                  }}
                >
                  {data.user?.name ? data.user.name.charAt(0).toUpperCase() : 'U'}
                </div>
                <span className="fs-8 fw-semibold" style={{ color: theme.textPrimary }}>
                  {data.user?.name?.split(' ')[0] || 'Profile'}
                </span>
              </button>
            </div>
          </header>

          {/* MOBILE TOP HEADER (Visible on < 1024px: d-flex d-lg-none) */}
          <header
            className="fin-mobile-header d-flex d-lg-none"
            style={{
              backgroundColor: theme.tabBlurBg,
              borderColor: theme.borderHairline,
            }}
          >
            <div className="d-flex align-items-center gap-2.5" onClick={() => setIsProfileOpen(true)}>
              <div
                className="rounded-3 d-flex align-items-center justify-content-center text-white fw-bold shadow-sm"
                style={{
                  width: '36px',
                  height: '36px',
                  minWidth: '36px',
                  background: branding.gradient,
                  fontSize: '16px',
                }}
              >
                {branding.symbol}
              </div>
              <div>
                <h1 className="fs-6 fw-bold mb-0" style={{ color: theme.textPrimary, letterSpacing: '-0.02em' }}>
                  {branding.name}
                </h1>
                <p className="fs-9 mb-0" style={{ color: theme.textMuted }}>
                  {data.user?.name || 'Personal Finance'}
                </p>
              </div>
            </div>

            <div className="d-flex align-items-center gap-0.5">
              <button
                type="button"
                onClick={() => {
                  haptics.light();
                  setActiveTab(activeTab === 'documents' ? 'dashboard' : 'documents');
                }}
                className="btn btn-sm p-1.5 rounded-circle border-0 cursor-pointer"
                style={{
                  backgroundColor: activeTab === 'documents' ? theme.accentSoft : 'transparent',
                  color: activeTab === 'documents' ? theme.accentPrimary : theme.textSecondary,
                }}
                title="Secure Document Vault"
                aria-label="Open Document Vault"
              >
                <FolderLock size={17} />
              </button>

              <button
                type="button"
                onClick={() => {
                  haptics.light();
                  if (activeTab !== 'analytics') {
                    setAnalyticsSection('trace');
                    setActiveTab('analytics');
                  } else {
                    setActiveTab('dashboard');
                  }
                }}
                className="btn btn-sm p-1.5 rounded-circle border-0 cursor-pointer"
                style={{
                  backgroundColor: activeTab === 'analytics' ? theme.accentSoft : 'transparent',
                  color: activeTab === 'analytics' ? theme.accentPrimary : theme.textSecondary,
                }}
                title="Analytics & Reports"
                aria-label="Open Analytics"
              >
                <BarChart3 size={17} />
              </button>

              <button
                type="button"
                onClick={togglePrivacyMode}
                className="btn btn-sm p-1.5 rounded-circle border-0 cursor-pointer"
                style={{
                  backgroundColor: isPrivacyMode ? theme.accentSoft : 'transparent',
                  color: isPrivacyMode ? theme.accentPrimary : theme.textSecondary,
                }}
                title="Toggle Privacy Mode"
              >
                {isPrivacyMode ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>

              <button
                type="button"
                onClick={handleToggleTheme}
                className="btn btn-sm p-1.5 rounded-circle border-0 cursor-pointer"
                style={{
                  backgroundColor: 'transparent',
                  color: theme.textSecondary,
                }}
                title="Toggle Theme"
              >
                {resolvedThemeName === 'phonepe' ? <Sparkles size={17} className="text-purple-400" /> : resolvedThemeName === 'dark' ? <Sun size={17} className="text-amber-400" /> : <Moon size={17} className="text-indigo-400" />}
              </button>

              <button
                type="button"
                onClick={() => loadData(false)}
                className="btn btn-sm p-1.5 rounded-circle border-0 cursor-pointer"
                style={{
                  backgroundColor: 'transparent',
                  color: theme.textSecondary,
                }}
                title="Refresh"
              >
                <RefreshCw size={17} className={refreshing ? 'animate-spin text-purple-400' : ''} />
              </button>

              <button
                type="button"
                onClick={() => setIsProfileOpen(true)}
                className="rounded-circle border-0 p-0 cursor-pointer ms-0.5"
                style={{
                  width: '32px',
                  height: '32px',
                  background: branding.gradient,
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: '13px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                title="Profile"
              >
                {data.user?.name ? data.user.name.charAt(0).toUpperCase() : 'U'}
              </button>
            </div>
          </header>

          {/* SCROLLABLE SCREEN CONTENT CONTAINER */}
          <div
            ref={scrollContainerRef}
            className="flex-grow-1 overflow-y-auto no-scrollbar app-scroll-content fin-content-scroll"
          >
            <div className="fin-content-container">
              {/* Dynamic Notification Toast Overlay */}
              <NotificationToast theme={theme} />

              {/* PWA "Add to Home Screen" Native Install Trigger */}
              <PwaInstallBanner theme={theme} branding={branding} />

                  {/* TAB 1: BENTO DASHBOARD VIEW */}
                  {activeTab === 'dashboard' && (
                    <BentoDashboardView
                      user={data.user}
                      metrics={data.metrics}
                      bankAccounts={data.bankAccounts || []}
                      recentExpenses={data.recentExpenses || []}
                      allExpenses={data.allExpenses || data.recentExpenses || []}
                      bankTransactions={data.bankTransactions || []}
                      loanRepayments={data.loanRepayments || []}
                      erpForecast={data.erpForecast}
                      loans={data.loans || []}
                      categoryDistribution={data.categoryDistribution || []}
                      dailySpendingHistory={data.dailySpendingHistory || []}
                      theme={theme}
                      themeMode={resolvedThemeName}
                      branding={branding}
                      isPrivacyMode={isPrivacyMode}
                      onTogglePrivacyMode={togglePrivacyMode}
                      onToggleTheme={handleToggleTheme}
                      onOpenQuickAdd={() => {
                        setEditingExpense(null);
                        setIsQuickAddOpen(true);
                      }}
                      onOpenVoiceLogger={() => setIsVoiceLoggerOpen(true)}
                      onOpenSavingsGoals={() => setIsSavingsGoalsOpen(true)}
                      onOpenBillRadar={() => setIsBillRadarOpen(true)}
                      onOpenReceiptScanner={() => setIsReceiptScannerOpen(true)}
                      onOpenInfographicShare={() => setIsInfographicShareOpen(true)}
                      onNavigateToAnalytics={(sec = 'trace') => {
                        setAnalyticsSection(sec);
                        setActiveTab('analytics');
                      }}
                      onOpenProfile={() => setIsProfileOpen(true)}
                      onOpenBudgetConfig={() => setIsBudgetConfigOpen(true)}
                      onOpenBankAction={(tab, bankId) => {
                        setBankActionTab(tab || 'transfer');
                        setBankActionBankId(bankId);
                        setIsBankActionOpen(true);
                      }}
                      onOpenSplitBill={() => setIsSplitBillOpen(true)}
                      onNavigateToLedger={() => setActiveTab('expenses')}
                      onNavigateToDebts={() => setActiveTab('debts')}
                      onNavigateToVault={() => setActiveTab('documents')}
                      onEditExpense={(exp) => {
                        setEditingExpense(exp);
                        setIsQuickAddOpen(true);
                      }}
                      onDeleteExpense={handleDeleteExpense}
                      onRefresh={() => loadData(false)}
                      isRefreshing={refreshing}
                      toastMessage={toastMessage}
                    />
                  )}

                  {/* TAB 2: EXPENSES & FULL LEDGER (Clean 2x2 Bento Grid) */}
                  {activeTab === 'expenses' && (
                    <ErrorBoundary fallbackTitle="Could not load transaction history">
                      <Suspense fallback={<TabLoadingFallback />}>
                        <div className="pb-24">
                          <TransactionHistoryView
                            expenses={data.allExpenses || data.recentExpenses || []}
                            categories={data.categories || []}
                            paymentMethods={data.paymentMethods || []}
                            bankAccounts={data.bankAccounts || []}
                            metrics={data.metrics}
                            isPrivacyMode={isPrivacyMode}
                            theme={theme}
                            themeMode={resolvedThemeName}
                            onDelete={handleDeleteExpense}
                            onEdit={(exp) => {
                              setEditingExpense(exp);
                              setIsQuickAddOpen(true);
                            }}
                            onRefresh={() => loadData(false)}
                          />
                        </div>
                      </Suspense>
                    </ErrorBoundary>
                  )}

                  {/* TAB 3: LOANS & DEBT TRACKER MODULE */}
                  {activeTab === 'debts' && (
                    <ErrorBoundary fallbackTitle="Could not load loan tracker">
                      <Suspense fallback={<TabLoadingFallback />}>
                        <div className="pb-24">
                          <LoanListView
                            loans={data.loans || []}
                            expenses={data.allExpenses || data.recentExpenses || []}
                            bankAccounts={data.bankAccounts}
                            loanCategories={data.loanCategories}
                            monthlyIncome={data.user?.monthlyIncome}
                            onOpenCategoryManager={() => setIsCategoriesOpen(true)}
                            onRefresh={() => loadData(false)}
                          />
                        </div>
                      </Suspense>
                    </ErrorBoundary>
                  )}

                  {/* TAB 4: ANALYTICS & REPORTS */}
                  {activeTab === 'analytics' && (
                    <ErrorBoundary fallbackTitle="Could not load financial analytics">
                      <Suspense fallback={<TabLoadingFallback />}>
                        <div className="pb-24">
                          <AnalyticsView
                            metrics={data.metrics}
                            loans={data.loans || []}
                            bankAccounts={data.bankAccounts}
                            bankTransactions={data.bankTransactions || []}
                            loanRepayments={data.loanRepayments || []}
                            plannedEvents={data.plannedEvents || []}
                            erpForecast={data.erpForecast}
                            dailySpendingHistory={data.dailySpendingHistory || []}
                            categoryDistribution={data.categoryDistribution || []}
                            debtRepaymentDistribution={data.debtRepaymentDistribution || []}
                            allExpenses={data.allExpenses || data.recentExpenses || []}
                            user={data.user}
                            initialSection={analyticsSection}
                            onRefresh={() => loadData(false)}
                            onDeleteExpense={handleDeleteExpense}
                            onOpenSavingsGoals={() => setIsSavingsGoalsOpen(true)}
                            onOpenDebtSimulator={() => setActiveTab('debts')}
                          />
                        </div>
                      </Suspense>
                    </ErrorBoundary>
                  )}

                  {/* TAB 5: MY DOCUMENTS & SECURE VAULT */}
                  {activeTab === 'documents' && (
                    <ErrorBoundary fallbackTitle="Could not load document vault">
                      <Suspense fallback={<TabLoadingFallback />}>
                        <div className="pb-24">
                          <DocumentsView onBack={() => setActiveTab('dashboard')} />
                        </div>
                      </Suspense>
                    </ErrorBoundary>
                  )}

                  {/* TAB 6: SETTINGS & LIVE THEME TOKENS */}
                  {activeTab === 'settings' && (
                    <AppearanceSettingsView
                      theme={theme}
                      themePreference={themePreference}
                      setThemePreference={setThemePreference}
                      user={data.user}
                      metrics={data.metrics}
                      bankAccounts={data.bankAccounts || []}
                      onOpenCategories={() => setIsCategoriesOpen(true)}
                      onOpenBudgetConfig={() => setIsBudgetConfigOpen(true)}
                      onOpenEmailConfig={() => setIsEmailConfigOpen(true)}
                      onOpenDocuments={() => setActiveTab('documents')}
                      onLockApp={() => {
                        sessionStorage.removeItem('finTracker_is_unlocked');
                        localStorage.setItem('finTracker_app_lock_enabled', 'true');
                        setIsAppLocked(true);
                      }}
                      onLogout={handleLogout}
                    />
                  )}
                </div>
              </div>

              {/* Floating "Move to Top" Trigger (Hidden when any modal is open to prevent collision) */}
              {showScrollTop && !isAnyModalOpen && (
                <button
                  type="button"
                  onClick={handleScrollToTop}
                  className="app-scroll-to-top-btn border-0 animate-scaleUp"
                  style={{
                    backgroundColor: theme.accentPrimary,
                    color: theme.accentText || '#FFFFFF',
                  }}
                  title="Move to Top"
                  aria-label="Move to Top"
                >
                  <ChevronUp size={18} strokeWidth={2.5} />
                </button>
              )}

              {/* Modern Fixed Bottom Navigation Dock for Mobile (< 1024px) */}
              <nav
                className="fin-mobile-bottom-dock d-flex d-lg-none"
                style={{
                  backgroundColor: theme.tabBlurBg,
                  borderColor: theme.borderHairline,
                }}
              >
                {/* Tab 1: Overview */}
                <button
                  type="button"
                  onClick={() => {
                    haptics.light();
                    setActiveTab('dashboard');
                  }}
                  className="d-flex flex-column align-items-center gap-1 px-2.5 py-1.5 rounded-2xl border-0 cursor-pointer transition active:scale-95"
                  style={{
                    backgroundColor: activeTab === 'dashboard' ? theme.accentSoft : 'transparent',
                    minWidth: '54px',
                  }}
                >
                  <LayoutDashboard
                    size={20}
                    style={{ color: activeTab === 'dashboard' ? theme.accentPrimary : theme.textMuted }}
                  />
                  <span
                    className="fw-semibold"
                    style={{
                      fontSize: '11px',
                      color: activeTab === 'dashboard' ? theme.accentPrimary : theme.textMuted,
                    }}
                  >
                    Overview
                  </span>
                </button>

                {/* Tab 2: Ledger */}
                <button
                  type="button"
                  onClick={() => {
                    haptics.light();
                    setActiveTab('expenses');
                  }}
                  className="d-flex flex-column align-items-center gap-1 px-2.5 py-1.5 rounded-2xl border-0 cursor-pointer transition active:scale-95"
                  style={{
                    backgroundColor: activeTab === 'expenses' ? theme.accentSoft : 'transparent',
                    minWidth: '54px',
                  }}
                >
                  <ReceiptText
                    size={20}
                    style={{ color: activeTab === 'expenses' ? theme.accentPrimary : theme.textMuted }}
                  />
                  <span
                    className="fw-semibold"
                    style={{
                      fontSize: '11px',
                      color: activeTab === 'expenses' ? theme.accentPrimary : theme.textMuted,
                    }}
                  >
                    Ledger
                  </span>
                </button>

                {/* Tab 3: CENTER ELEVATED '+' QUICK EXPENSE BUTTON */}
                <button
                  type="button"
                  onClick={() => {
                    haptics.medium();
                    setEditingExpense(null);
                    setIsQuickAddOpen(true);
                  }}
                  className="rounded-circle border-0 d-flex align-items-center justify-content-center cursor-pointer transition active:scale-90"
                  style={{
                    width: '52px',
                    height: '52px',
                    marginTop: '-24px',
                    background: 'linear-gradient(135deg, #6739B7 0%, #5f259f 100%)',
                    boxShadow: '0 8px 24px rgba(95, 37, 159, 0.5)',
                    color: '#FFFFFF',
                    flexShrink: 0,
                  }}
                  title="Quick Add Expense"
                >
                  <Plus size={26} strokeWidth={2.8} />
                </button>

                {/* Tab 4: Debts */}
                <button
                  type="button"
                  onClick={() => {
                    haptics.light();
                    setActiveTab('debts');
                  }}
                  className="d-flex flex-column align-items-center gap-1 px-2.5 py-1.5 rounded-2xl border-0 cursor-pointer transition active:scale-95"
                  style={{
                    backgroundColor: activeTab === 'debts' ? theme.accentSoft : 'transparent',
                    minWidth: '54px',
                  }}
                >
                  <Landmark
                    size={20}
                    style={{ color: activeTab === 'debts' ? theme.accentPrimary : theme.textMuted }}
                  />
                  <span
                    className="fw-semibold"
                    style={{
                      fontSize: '11px',
                      color: activeTab === 'debts' ? theme.accentPrimary : theme.textMuted,
                    }}
                  >
                    Debts
                  </span>
                </button>

                {/* Tab 5: Settings */}
                <button
                  type="button"
                  onClick={() => {
                    haptics.light();
                    setActiveTab('settings');
                  }}
                  className="d-flex flex-column align-items-center gap-1 px-2.5 py-1.5 rounded-2xl border-0 cursor-pointer transition active:scale-95"
                  style={{
                    backgroundColor: activeTab === 'settings' ? theme.accentSoft : 'transparent',
                    minWidth: '54px',
                  }}
                >
                  <SettingsIcon
                    size={20}
                    style={{ color: activeTab === 'settings' ? theme.accentPrimary : theme.textMuted }}
                  />
                  <span
                    className="fw-semibold"
                    style={{
                      fontSize: '11px',
                      color: activeTab === 'settings' ? theme.accentPrimary : theme.textMuted,
                    }}
                  >
                    Settings
                  </span>
                </button>
              </nav>
            </div>
          </div>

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
            onDelete={(id) => {
              setIsQuickAddOpen(false);
              setEditingExpense(null);
              handleDeleteExpense(id);
            }}
            dailyTarget={data.metrics.dailyTarget}
            spentToday={data.metrics.spentToday}
            erpForecast={data.erpForecast}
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

      {/* Feature 1: Fast Voice & Natural Language Logger Modal */}
      {isVoiceLoggerOpen && (
        <Suspense fallback={null}>
          <FastVoiceLoggerModal
            isOpen={isVoiceLoggerOpen}
            onClose={() => setIsVoiceLoggerOpen(false)}
            onSaveExpense={handleQuickAdd}
            categories={data.categories || []}
            bankAccounts={data.bankAccounts || []}
            paymentMethods={data.paymentMethods || []}
            theme={theme}
          />
        </Suspense>
      )}

      {/* Feature 2: Visual Savings Goals & Round-Up Digital Gullak */}
      {isSavingsGoalsOpen && (
        <Suspense fallback={null}>
          <SavingsGoalsModal
            isOpen={isSavingsGoalsOpen}
            onClose={() => setIsSavingsGoalsOpen(false)}
            expenses={data.allExpenses || data.recentExpenses || []}
            theme={theme}
            isPrivacyMode={isPrivacyMode}
          />
        </Suspense>
      )}

      {/* Feature 4: Subscriptions & EMI Auto-Debit Calendar Radar */}
      {isBillRadarOpen && (
        <Suspense fallback={null}>
          <BillRadarModal
            isOpen={isBillRadarOpen}
            onClose={() => setIsBillRadarOpen(false)}
            bankAccounts={data.bankAccounts || []}
            loans={data.loans || []}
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
            theme={theme}
            isPrivacyMode={isPrivacyMode}
          />
        </Suspense>
      )}

      {/* Feature 5: Smart Receipt / Bill Photo OCR Scanner */}
      {isReceiptScannerOpen && (
        <Suspense fallback={null}>
          <ReceiptScannerModal
            isOpen={isReceiptScannerOpen}
            onClose={() => setIsReceiptScannerOpen(false)}
            onSaveExpense={handleQuickAdd}
            categories={data.categories || []}
            bankAccounts={data.bankAccounts || []}
            paymentMethods={data.paymentMethods || []}
            theme={theme}
          />
        </Suspense>
      )}

      {/* Feature 6: 1-Tap Story Infographic Generator */}
      {isInfographicShareOpen && (
        <Suspense fallback={null}>
          <InfographicShareModal
            isOpen={isInfographicShareOpen}
            onClose={() => setIsInfographicShareOpen(false)}
            user={data.user}
            metrics={data.metrics}
            bankAccounts={data.bankAccounts || []}
            expenses={data.allExpenses || data.recentExpenses || []}
            dailySpendingHistory={data.dailySpendingHistory || []}
            categoryDistribution={data.categoryDistribution || []}
            branding={branding}
            theme={theme}
            isPrivacyMode={isPrivacyMode}
          />
        </Suspense>
      )}

      {phonePeReceipt && (
        <Suspense fallback={null}>
          <PhonePeSuccessModal
            isOpen={Boolean(phonePeReceipt)}
            onClose={() => setPhonePeReceipt(null)}
            data={phonePeReceipt}
          />
        </Suspense>
      )}

      {isAppLocked && (
        <AppLockModal
          onUnlock={() => setIsAppLocked(false)}
          onLogout={() => {
            setIsAppLocked(false);
            sessionStorage.removeItem('finTracker_is_unlocked');
            handleLogout();
          }}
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

    </div>
  );
};
