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
  Minimize2
} from 'lucide-react';
import { shareDailySummaryToWhatsApp, downloadJsonBackup } from './services/shareService';
import { exportMonthlyFinancialDigestPDF } from './services/exportService';
import { haptics } from './utils/haptics';

// ============================================================================
// ARCHITECTURE SOURCE FILES (For Desktop Inspector)
// ============================================================================
const SOURCE_FILES: Record<string, string> = {
  'unistyles.ts': `import { UnistylesRegistry } from 'react-native-unistyles';
import { lightTheme, darkTheme } from './semantic';

export const breakpoints = {
  xs: 0,
  sm: 380,
  md: 768,
} as const;

UnistylesRegistry
  .addBreakpoints(breakpoints)
  .addThemes({
    light: lightTheme,
    dark: darkTheme,
  })
  .addConfig({
    adaptiveThemes: true,
  });`,

  'BentoCard.tsx': `import React from 'react';
import { View, ViewProps } from 'react-native';
import { createStyleSheet, useStyles } from 'react-native-unistyles';
import { PressableScale } from './PressableScale';

export function BentoCard({ interactive, onPress, style, children, ...rest }: any) {
  const { styles } = useStyles(stylesheet);
  const content = (
    <View style={[styles.card, style]} {...rest}>
      {children}
    </View>
  );

  if (interactive && onPress) {
    return <PressableScale onPress={onPress}>{content}</PressableScale>;
  }
  return content;
}`,

  'PressableScale.tsx': `import React from 'react';
import { Pressable } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function PressableScale({ children, onPressIn, onPressOut, ...props }: any) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      onPressIn={(e) => {
        scale.value = withSpring(0.97, { damping: 15, stiffness: 300 });
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.value = withSpring(1, { damping: 15, stiffness: 300 });
        onPressOut?.(e);
      }}
      style={animatedStyle}
      {...props}
    >
      {children}
    </AnimatedPressable>
  );
}`,

  'DashboardScreen.tsx': `import React from 'react';
import { View } from 'react-native';
import { ScreenContainer, BentoCard, AppText } from '@/components/ui';
import { useDashboardData } from '../hooks/useDashboardData';

export default function DashboardScreen() {
  const { data } = useDashboardData();

  return (
    <ScreenContainer>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <BentoCard style={{ flex: 1 }} interactive>
          <AppText variant="caption">Sprint Goal</AppText>
          <AppText variant="metric">78%</AppText>
        </BentoCard>
        <BentoCard style={{ flex: 1 }} interactive>
          <AppText variant="caption">Net Balance</AppText>
          <AppText variant="metric">₹25,104.00</AppText>
        </BentoCard>
      </View>
    </ScreenContainer>
  );
}`
};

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
      setShowScrollTop(elScroll > 240 || winScroll > 240);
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
  const [isStudioExpanded, setIsStudioExpanded] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<'tokens' | 'specs' | 'code'>('tokens');
  const [selectedCodeFile, setSelectedCodeFile] = useState<string>('unistyles.ts');
  const [copiedCode, setCopiedCode] = useState(false);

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
    <div
      className="min-vh-100 d-flex flex-column"
      style={{
        backgroundColor: theme.bgCanvas,
        color: theme.textPrimary,
        fontFamily: 'var(--ios-font)',
      }}
    >
      {/* Top Studio Header (Desktop / Tablet) */}
      <header
        className="d-none d-lg-flex align-items-center justify-content-between px-4 py-2.5 border-bottom sticky-top z-3"
        style={{
          backgroundColor: theme.tabBlurBg || (resolvedThemeName === 'light' ? 'rgba(255, 255, 255, 0.85)' : 'rgba(15, 23, 42, 0.85)'),
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          borderColor: theme.borderHairline,
        }}
      >
        <div className="d-flex align-items-center gap-3">
          <div
            className="rounded-3 d-flex align-items-center justify-content-center text-white fw-bold shadow-sm"
            style={{
              width: '36px',
              height: '36px',
              background: branding.gradient,
              fontSize: '18px',
            }}
          >
            {branding.symbol}
          </div>
          <div>
            <div className="d-flex align-items-center gap-2">
              <h1 className="fs-6 fw-bold mb-0" style={{ letterSpacing: '-0.02em', color: theme.textPrimary }}>
                {branding.name} • React Native Unistyles + Reanimated Studio
              </h1>
              <span
                className="badge-soft badge-soft-success py-0 px-2 fw-semibold"
                style={{ fontSize: '11px' }}
              >
                120 FPS UI-Thread
              </span>
            </div>
            <p className="fs-9 mb-0" style={{ color: theme.textMuted }}>
              Interactive Bento-Grid Output, 3-Tier Semantic Tokens &amp; Optimistic Mutation Flow
            </p>
          </div>
        </div>

        {/* Quick Studio Controls */}
        <div className="d-flex align-items-center gap-2">
          <button
            type="button"
            onClick={() => loadData(false)}
            className="btn btn-sm d-flex align-items-center gap-1.5 px-3 py-1.5 rounded-3 fs-8 fw-semibold cursor-pointer"
            style={{
              backgroundColor: theme.surfaceCard,
              borderColor: theme.borderHairline,
              color: theme.textPrimary,
            }}
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin text-indigo-400' : ''} />
            <span>Simulate Fetch</span>
          </button>

          <button
            type="button"
            onClick={handleToggleTheme}
            className="btn btn-sm d-flex align-items-center gap-1.5 px-3 py-1.5 rounded-3 fs-8 fw-semibold cursor-pointer text-white"
            style={{ backgroundColor: theme.accentPrimary, border: 'none' }}
            title="Cycle: PhonePe Purple -> Daylight -> Dark"
          >
            {resolvedThemeName === 'phonepe' ? <Sparkles size={13} /> : resolvedThemeName === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
            <span>Theme: {resolvedThemeName.toUpperCase()}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsStudioExpanded(!isStudioExpanded)}
            className="btn btn-sm d-flex align-items-center gap-1.5 px-2.5 py-1.5 rounded-3 fs-8 fw-semibold cursor-pointer"
            style={{
              backgroundColor: theme.surfaceCard,
              borderColor: theme.borderHairline,
              color: theme.textSecondary,
            }}
            title={isStudioExpanded ? 'Switch to Split Studio' : 'Expand Device View'}
          >
            {isStudioExpanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            <span>{isStudioExpanded ? 'Split Studio' : 'Full Device'}</span>
          </button>
        </div>
      </header>

      {/* Main Workspace (Split on Desktop, Full-bleed on Mobile) */}
      <div className="flex-grow-1 w-100 d-flex justify-content-center align-items-center p-0 p-lg-4">
        <div
          className={`w-100 ${isStudioExpanded ? 'd-flex justify-content-center' : 'row g-4 align-items-start justify-content-center'}`}
          style={{ maxWidth: isStudioExpanded ? '460px' : '1400px' }}
        >
          {/* LEFT / CENTER COLUMN: INTERACTIVE MOBILE DEVICE PREVIEW */}
          <div className={isStudioExpanded ? 'w-100' : 'col-12 col-lg-5 d-flex justify-content-center'}>
            <div className="app-device-bezel">
              <div
                className="app-mobile-shell"
                style={{
                  backgroundColor: theme.bgCanvas,
                  color: theme.textPrimary,
                }}
              >
                {/* Dynamic Island & In-App Notification Toast Overlay */}
                <NotificationToast theme={theme} />

                {/* iOS Status Bar + Dynamic Island (Rendered on Desktop / Tablet Simulator) */}
                <div
                  className="pt-2.5 pb-2 px-5 d-none d-sm-flex align-items-center justify-content-between z-2 select-none border-bottom border-white border-opacity-5"
                  style={{ fontSize: '12px', fontWeight: 600, color: theme.textPrimary }}
                >
                  <span style={{ fontVariantNumeric: 'tabular-nums' }}>9:41</span>

                  {/* Dynamic Island */}
                  <div
                    className="rounded-pill d-flex align-items-center justify-content-end px-2"
                    style={{ width: '104px', height: '26px', backgroundColor: '#000000', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.1)' }}
                  >
                    <div
                      className="rounded-circle"
                      style={{ width: '9px', height: '9px', backgroundColor: '#1e1b4b', border: '1px solid rgba(99,102,241,0.5)' }}
                    />
                  </div>

                  {/* Status Icons */}
                  <div className="d-flex align-items-center gap-1.5" style={{ color: theme.textSecondary }}>
                    <div className="d-flex align-items-end" style={{ height: '10px', gap: '1.5px' }}>
                      <span className="rounded-full" style={{ width: '2px', height: '4px', backgroundColor: 'currentColor' }} />
                      <span className="rounded-full" style={{ width: '2px', height: '6px', backgroundColor: 'currentColor' }} />
                      <span className="rounded-full" style={{ width: '2px', height: '8px', backgroundColor: 'currentColor' }} />
                      <span className="rounded-full" style={{ width: '2px', height: '10px', backgroundColor: 'currentColor' }} />
                    </div>
                    <div className="p-0.5 rounded-1 border border-current d-flex align-items-center" style={{ width: '20px', height: '10px' }}>
                      <div className="w-100 h-100 rounded-1" style={{ backgroundColor: 'currentColor' }} />
                    </div>
                  </div>
                </div>

                {/* Scrollable Screen Content (With ample pb-32 bottom dock clearance and 16px lateral padding) */}
                <div
                  ref={scrollContainerRef}
                  className="flex-grow-1 overflow-y-auto no-scrollbar app-scroll-content"
                  style={{
                    padding: '16px 16px 120px 16px',
                    width: '100%',
                    maxWidth: '100vw',
                    overflowX: 'hidden',
                  }}
                >
                  {/* TAB 1: BENTO DASHBOARD VIEW */}
                  {activeTab === 'dashboard' && (
                    <BentoDashboardView
                      user={data.user}
                      metrics={data.metrics}
                      bankAccounts={data.bankAccounts || []}
                      recentExpenses={data.recentExpenses || []}
                      loans={data.loans || []}
                      categoryDistribution={data.categoryDistribution || []}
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
                      onOpenProfile={() => setIsProfileOpen(true)}
                      onOpenBudgetConfig={() => setIsBudgetConfigOpen(true)}
                      onOpenBankAction={(tab, bankId) => {
                        setBankActionTab(tab || 'transfer');
                        setBankActionBankId(bankId);
                        setIsBankActionOpen(true);
                      }}
                      onOpenSplitBill={() => setIsSplitBillOpen(true)}
                      onNavigateToLedger={() => setActiveTab('expenses')}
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
                            dailySpendingHistory={data.dailySpendingHistory || []}
                            categoryDistribution={data.categoryDistribution || []}
                            allExpenses={data.allExpenses || data.recentExpenses || []}
                            user={data.user}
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
                          <DocumentsView />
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

                {/* Floating "Move to Top" Action Trigger (Appears when scrolled down) */}
                {showScrollTop && (
                  <button
                    type="button"
                    onClick={handleScrollToTop}
                    className="position-absolute d-flex align-items-center justify-content-center border-0 cursor-pointer transition animate-scaleUp active:scale-90"
                    style={{
                      bottom: '78px',
                      right: '16px',
                      width: '44px',
                      height: '44px',
                      borderRadius: '50%',
                      backgroundColor: theme.accentPrimary,
                      color: theme.accentText || '#FFFFFF',
                      boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
                      zIndex: 1040,
                    }}
                    title="Move to Top"
                    aria-label="Move to Top"
                  >
                    <ChevronUp size={22} />
                  </button>
                )}

                {/* Modern Fixed Bottom Navigation Dock with Elevated Center '+' Action Button */}
                <div
                  className="app-bottom-dock position-absolute bottom-0 start-0 end-0 px-3 pt-2 pb-3 d-flex align-items-center justify-content-between z-3"
                  style={{
                    backgroundColor: theme.tabBlurBg,
                    backdropFilter: 'blur(20px)',
                    WebkitBackdropFilter: 'blur(20px)',
                    borderTop: `1px solid ${theme.borderHairline}`,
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
                    <Home
                      size={18}
                      style={{ color: activeTab === 'dashboard' ? theme.accentPrimary : theme.textMuted }}
                    />
                    <span
                      className="fw-semibold"
                      style={{
                        fontSize: '10px',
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
                    <BarChart3
                      size={18}
                      style={{ color: activeTab === 'expenses' ? theme.accentPrimary : theme.textMuted }}
                    />
                    <span
                      className="fw-semibold"
                      style={{
                        fontSize: '10px',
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
                      width: '48px',
                      height: '48px',
                      marginTop: '-20px',
                      background: 'linear-gradient(135deg, #6739B7 0%, #5f259f 100%)',
                      boxShadow: '0 8px 20px rgba(95, 37, 159, 0.45)',
                      color: '#FFFFFF',
                      flexShrink: 0,
                    }}
                    title="Quick Add Expense"
                  >
                    <Plus size={24} strokeWidth={2.8} />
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
                      size={18}
                      style={{ color: activeTab === 'debts' ? theme.accentPrimary : theme.textMuted }}
                    />
                    <span
                      className="fw-semibold"
                      style={{
                        fontSize: '10px',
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
                      size={18}
                      style={{ color: activeTab === 'settings' ? theme.accentPrimary : theme.textMuted }}
                    />
                    <span
                      className="fw-semibold"
                      style={{
                        fontSize: '10px',
                        color: activeTab === 'settings' ? theme.accentPrimary : theme.textMuted,
                      }}
                    >
                      Settings
                    </span>
                  </button>
                </div>

                {/* iOS Home Indicator (Rendered on Desktop / Tablet Simulator) */}
                <div className="position-absolute bottom-0 start-0 end-0 pb-1 d-none d-sm-flex justify-content-center pointer-events-none z-3">
                  <div
                    className="rounded-full opacity-40"
                    style={{ width: '128px', height: '4px', backgroundColor: theme.textPrimary }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: ARCHITECTURE, TOKENS & CODE INSPECTOR (Desktop only) */}
          {!isStudioExpanded && (
            <div className="d-none d-lg-block col-lg-7">
              <div
                className="rounded-4 overflow-hidden border"
                style={{
                  backgroundColor: resolvedThemeName === 'dark' ? 'rgba(17, 24, 39, 0.75)' : '#FFFFFF',
                  borderColor: theme.borderHairline,
                  boxShadow: theme.cardShadow,
                  minHeight: '820px',
                }}
              >
                {/* Inspector Navigation Tabs */}
                <div
                  className="px-4 pt-3 border-bottom d-flex align-items-center justify-content-between"
                  style={{
                    backgroundColor: theme.surfaceSubtle,
                    borderColor: theme.borderHairline,
                  }}
                >
                  <div className="d-flex align-items-center gap-2">
                    {[
                      { id: 'tokens', label: '3-Tier Design Tokens', icon: Palette },
                      { id: 'specs', label: 'Component & Flow Specs', icon: Layers },
                      { id: 'code', label: 'TypeScript Source', icon: Code2 },
                    ].map((t) => {
                      const Icon = t.icon;
                      const active = inspectorTab === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setInspectorTab(t.id as any)}
                          className="px-3 py-2 fs-8 fw-bold d-flex align-items-center gap-1.5 border-0 bg-transparent cursor-pointer transition"
                          style={{
                            borderBottom: active ? `2px solid ${theme.accentPrimary}` : '2px solid transparent',
                            color: active ? theme.accentPrimary : theme.textMuted,
                          }}
                        >
                          <Icon size={14} />
                          <span>{t.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <span className="fs-9 font-mono" style={{ color: theme.textMuted }}>
                    Active Theme: <strong style={{ color: theme.accentPrimary }}>{resolvedThemeName}</strong>
                  </span>
                </div>

                {/* Inspector Body */}
                <div className="p-4 overflow-y-auto" style={{ maxHeight: '740px' }}>
                  {/* TAB 1: TOKENS */}
                  {inspectorTab === 'tokens' && (
                    <div className="space-y-4">
                      <div>
                        <h6 className="fw-bold mb-1" style={{ color: theme.textPrimary }}>
                          Tier 2: Live Semantic Token Mapping (<code>src/theme/semantic.ts</code>)
                        </h6>
                        <p className="fs-8 mb-3" style={{ color: theme.textMuted }}>
                          Toggle Light/Dark mode in the header to inspect how semantic tokens remap native views directly.
                        </p>
                      </div>

                      <div className="row g-2">
                        {Object.entries(theme)
                          .filter(([k]) => k !== 'name')
                          .map(([key, value]) => (
                            <div key={key} className="col-6">
                              <div
                                className="p-3 rounded-3 border d-flex align-items-center justify-content-between gap-2"
                                style={{
                                  backgroundColor: theme.surfaceSubtle,
                                  borderColor: theme.borderHairline,
                                }}
                              >
                                <div className="min-w-0">
                                  <div className="font-mono fs-8 fw-bold truncate" style={{ color: theme.textPrimary }}>
                                    theme.colors.{key}
                                  </div>
                                  <div className="font-mono fs-9 truncate" style={{ color: theme.textMuted }}>
                                    {String(value)}
                                  </div>
                                </div>
                                {String(value).startsWith('#') || String(value).startsWith('rgba') ? (
                                  <div
                                    className="rounded-2 border shrink-0"
                                    style={{
                                      width: '28px',
                                      height: '28px',
                                      backgroundColor: String(value),
                                      borderColor: theme.borderHairline,
                                    }}
                                  />
                                ) : (
                                  <span className="badge-soft badge-soft-light fs-9 font-mono">shadow</span>
                                )}
                              </div>
                            </div>
                          ))}
                      </div>

                      <div
                        className="p-3.5 rounded-3 border"
                        style={{
                          backgroundColor: `${theme.accentPrimary}10`,
                          borderColor: `${theme.accentPrimary}30`,
                        }}
                      >
                        <h6 className="fs-8 fw-bold mb-2 d-flex align-items-center gap-1.5" style={{ color: theme.accentPrimary }}>
                          <Cpu size={14} />
                          <span>Tier 1: Immutable Scale Tokens (4pt / 8pt Grid)</span>
                        </h6>
                        <div className="row g-2 font-mono fs-9 text-center">
                          {Object.entries(PRIMITIVES.spacing).map(([k, v]) => (
                            <div key={k} className="col">
                              <div
                                className="p-2 rounded-2 border"
                                style={{
                                  backgroundColor: theme.surfaceCard,
                                  borderColor: theme.borderHairline,
                                }}
                              >
                                <div style={{ color: theme.textMuted }}>space.{k}</div>
                                <div className="fw-bold" style={{ color: theme.textPrimary }}>{v}px</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 2: SPECS */}
                  {inspectorTab === 'specs' && (
                    <div className="space-y-3">
                      <div>
                        <h6 className="fw-bold mb-1" style={{ color: theme.textPrimary }}>
                          Component Design Rules &amp; Runtime Data Lifecycle
                        </h6>
                        <p className="fs-8 mb-3" style={{ color: theme.textMuted }}>
                          Click any card, quick action button, or chart point inside the mobile preview to test live.
                        </p>
                      </div>

                      {[
                        {
                          name: '<BentoCard />',
                          tag: 'Surface & Elevation',
                          desc: '20px border radius, 16px internal padding. Uses soft low-opacity shadows in Light Mode and switches to 0 elevation + 1px hairline border (#1F2937) in Dark Mode for crisp OLED contrast.',
                        },
                        {
                          name: '<PressableScale />',
                          tag: 'Reanimated UI Thread',
                          desc: 'Wraps interactive cards and buttons. Springs scale to 0.97 on press-in and fires expo-haptics Light impact feedback on the native UI thread.',
                        },
                        {
                          name: '<AppText numeric />',
                          tag: 'Tabular Typography',
                          desc: 'Enforces fontVariant: ["tabular-nums"] on balances, percentages, and timestamps so live updates never cause horizontal layout jitter.',
                        },
                        {
                          name: '<AppBottomSheet /> + TanStack Query',
                          tag: 'Optimistic Mutation Flow',
                          desc: 'Tapping Quick Actions opens @gorhom/bottom-sheet. Submitting immediately inserts the item into FlashList, increments Net Balance, closes the sheet, and triggers a non-blocking Toast.',
                        },
                      ].map((spec) => (
                        <div
                          key={spec.name}
                          className="p-3.5 rounded-3 border"
                          style={{
                            backgroundColor: theme.surfaceSubtle,
                            borderColor: theme.borderHairline,
                          }}
                        >
                          <div className="d-flex align-items-center justify-content-between mb-1.5">
                            <code className="fw-bold" style={{ color: theme.accentPrimary }}>{spec.name}</code>
                            <span className="badge-soft badge-soft-light fs-9">{spec.tag}</span>
                          </div>
                          <p className="fs-8 mb-0" style={{ color: theme.textSecondary }}>{spec.desc}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* TAB 3: CODE */}
                  {inspectorTab === 'code' && (
                    <div className="space-y-3">
                      <div className="d-flex align-items-center justify-content-between gap-2 flex-wrap">
                        <div className="d-flex gap-1.5 flex-wrap">
                          {Object.keys(SOURCE_FILES).map((fileName) => (
                            <button
                              key={fileName}
                              type="button"
                              onClick={() => setSelectedCodeFile(fileName)}
                              className="px-2.5 py-1 rounded-2 fs-9 font-mono border-0 cursor-pointer transition"
                              style={{
                                backgroundColor: selectedCodeFile === fileName ? theme.accentPrimary : theme.surfaceSubtle,
                                color: selectedCodeFile === fileName ? '#FFFFFF' : theme.textSecondary,
                              }}
                            >
                              {fileName}
                            </button>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(SOURCE_FILES[selectedCodeFile]);
                            setCopiedCode(true);
                            setTimeout(() => setCopiedCode(false), 1800);
                          }}
                          className="btn btn-sm d-flex align-items-center gap-1.5 px-2.5 py-1 rounded-2 fs-9 cursor-pointer"
                          style={{
                            backgroundColor: theme.surfaceSubtle,
                            borderColor: theme.borderHairline,
                            color: theme.textPrimary,
                          }}
                        >
                          {copiedCode ? <Check size={12} className="text-emerald" /> : <Copy size={12} />}
                          <span>{copiedCode ? 'Copied' : 'Copy File'}</span>
                        </button>
                      </div>

                      <pre
                        className="p-3.5 rounded-3 border font-mono fs-8 overflow-x-auto"
                        style={{
                          backgroundColor: theme.surfaceSubtle,
                          borderColor: theme.borderHairline,
                          color: theme.textPrimary,
                          lineHeight: 1.5,
                        }}
                      >
                        <code>{SOURCE_FILES[selectedCodeFile]}</code>
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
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
