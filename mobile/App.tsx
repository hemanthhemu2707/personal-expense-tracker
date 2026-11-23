import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ActivityIndicator,
  AppState,
  AppStateStatus,
  SafeAreaView,
  Platform,
  Alert,
  TextInput,
  TouchableOpacity
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors } from './src/theme/colors';
import { storage } from './src/services/storage';
import { api } from './src/services/api';
import { haptics } from './src/services/haptics';
import { NativeHeader } from './src/components/NativeHeader';
import { BottomNavBar, TabType } from './src/components/BottomNavBar';
import { DashboardScreen } from './src/screens/DashboardScreen';
import { ExpensesScreen } from './src/screens/ExpensesScreen';
import { LoansScreen } from './src/screens/LoansScreen';
import { AnalyticsScreen } from './src/screens/AnalyticsScreen';
import { QuickExpenseModal } from './src/modals/QuickExpenseModal';
import { DeleteConfirmModal } from './src/modals/DeleteConfirmModal';
import { PinLockModal } from './src/modals/PinLockModal';
import { ProfileModal } from './src/modals/ProfileModal';
import {
  DashboardPayload,
  Expense,
  CreateExpenseDTO,
  RecurringSubscription
} from './src/types';

export default function App() {
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('dashboard');

  // Auth State
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authEmail, setAuthEmail] = useState('demo@user.com');
  const [authPassword, setAuthPassword] = useState('demo123');
  const [isAuthSubmitting, setIsAuthSubmitting] = useState(false);

  // PIN Lock State
  const [isPinEnabled, setIsPinEnabled] = useState(false);
  const [currentPin, setCurrentPin] = useState<string | null>(null);
  const [isLocked, setIsLocked] = useState(false);
  const [isPinSetupModal, setIsPinSetupModal] = useState(false);

  // Modals
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [expenseToDelete, setExpenseToDelete] = useState<Expense | null>(null);
  const [subscriptions, setSubscriptions] = useState<RecurringSubscription[]>([]);

  const appStateRef = useRef<AppStateStatus>((AppState.currentState as AppStateStatus) || 'active');

  // 1. Initial Load & Auto-load on App Resume / Open
  const loadDashboard = async (silent = false) => {
    if (!silent) setIsSyncing(true);
    try {
      const payload = await api.getDashboard();
      if (payload && payload.metrics) {
        setData(payload);
        setIsAuthenticated(true);
      }
    } catch (err: any) {
      console.warn('Dashboard load error:', err);
      // Try cached data if network failure
      const cached = await storage.getCachedDashboard();
      if (cached) {
        setData(cached);
        setIsAuthenticated(true);
      } else {
        setIsAuthenticated(false);
      }
    } finally {
      setIsLoading(false);
      setIsSyncing(false);
    }
  };

  // Check Auth & PIN on Mount
  useEffect(() => {
    const initialize = async () => {
      const token = await storage.getToken();
      const pinEnabled = await storage.isPinEnabled();
      const pin = await storage.getPin();
      const subs = await storage.getSubscriptions();

      setIsPinEnabled(pinEnabled);
      setCurrentPin(pin);
      setSubscriptions(subs);

      if (pinEnabled && pin) {
        setIsLocked(true);
      }

      if (token) {
        setIsAuthenticated(true);
        await loadDashboard();
      } else {
        setIsLoading(false);
      }
    };

    initialize();
  }, []);

  // Auto-refresh when app transitions from background to active (solves stale previous instance issue!)
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      if (
        appStateRef.current.match(/inactive|background/) &&
        nextAppState === 'active'
      ) {
        // App has come to the foreground: fresh reload guaranteed!
        storage.isPinEnabled().then(enabled => {
          if (enabled) {
            setIsLocked(true);
          }
        });
        loadDashboard(true);
      }
      appStateRef.current = nextAppState;
    });

    return () => {
      subscription.remove();
    };
  }, []);

  // Handle Login
  const handleLogin = async () => {
    if (!authEmail.trim() || !authPassword.trim()) {
      Alert.alert('Required', 'Please enter email and password');
      return;
    }
    setIsAuthSubmitting(true);
    try {
      await api.login(authEmail.trim(), authPassword.trim());
      haptics.success();
      setIsAuthenticated(true);
      await loadDashboard();
    } catch (err: any) {
      // If user doesn't exist, try auto-registering
      try {
        await api.register(authEmail.trim(), authPassword.trim(), 98000);
        haptics.success();
        setIsAuthenticated(true);
        await loadDashboard();
      } catch (regErr: any) {
        Alert.alert('Authentication Failed', err?.message || 'Could not log in');
      }
    } finally {
      setIsAuthSubmitting(false);
    }
  };

  // Handle Add Single Expense
  const handleSubmitExpense = async (dto: CreateExpenseDTO): Promise<boolean> => {
    try {
      const created = await api.createExpense(dto);
      // Optimistic update
      if (data) {
        const updatedExpenses = [created, ...data.recentExpenses];
        const newSpent = (data.metrics.spentToday || 0) + dto.amount;
        const newDailyRemaining = Math.max(0, (data.metrics.dailySpendingTarget || 0) - newSpent);
        setData({
          ...data,
          recentExpenses: updatedExpenses,
          metrics: {
            ...data.metrics,
            spentToday: newSpent,
            safeDailySpendRemaining: newDailyRemaining,
            todayVariance: Math.abs((data.metrics.dailySpendingTarget || 0) - newSpent)
          }
        });
      }
      // Background re-fetch to ensure exact SQL ledger balances
      loadDashboard(true);
      return true;
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not log expense');
      return false;
    }
  };

  // Handle Bulk Expenses
  const handleBulkSubmitExpenses = async (items: CreateExpenseDTO[]): Promise<boolean> => {
    try {
      for (const item of items) {
        await api.createExpense(item);
      }
      await loadDashboard(true);
      return true;
    } catch (err: any) {
      Alert.alert('Bulk Logging Error', err?.message || 'Failed to log some expenses');
      return false;
    }
  };

  // Optimistic 0ms Delete Expense
  const handleConfirmDelete = async () => {
    if (!expenseToDelete) return;
    const target = expenseToDelete;
    setExpenseToDelete(null);

    // Optimistically remove from state
    if (data) {
      const filtered = data.recentExpenses.filter(e => e.id !== target.id);
      setData({
        ...data,
        recentExpenses: filtered,
        metrics: {
          ...data.metrics,
          spentToday: Math.max(0, (data.metrics.spentToday || 0) - target.amount)
        }
      });
    }

    try {
      await api.deleteExpense(target.id);
      haptics.success();
      loadDashboard(true);
    } catch (err: any) {
      Alert.alert('Deletion Error', 'Could not delete from server. Refreshing...');
      loadDashboard();
    }
  };

  // 1-Tap Pay Recurring Bill
  const handlePayBill = async (bill: RecurringSubscription) => {
    try {
      await api.createExpense({
        amount: bill.amount,
        categoryId: 1,
        paymentMethodId: 1,
        bankAccountId: bill.bankAccountId,
        expenseDate: new Date().toISOString().split('T')[0],
        description: `Bill Payment: ${bill.name}`
      });

      // Update bill lastPaidMonthYear
      const currentMonthYear = new Date().toISOString().slice(0, 7);
      const updatedSubs = subscriptions.map(s =>
        s.id === bill.id ? { ...s, lastPaidMonthYear: currentMonthYear } : s
      );
      setSubscriptions(updatedSubs);
      await storage.saveSubscriptions(updatedSubs);

      haptics.success();
      Alert.alert('Bill Paid', `Paid ${bill.name} (₹${bill.amount}) and logged to ledger.`);
      loadDashboard(true);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not pay bill');
    }
  };

  // Toggle PIN
  const handleTogglePin = async (enabled: boolean) => {
    if (enabled && !currentPin) {
      setIsPinSetupModal(true);
    } else {
      setIsPinEnabled(enabled);
      await storage.setPinEnabled(enabled);
    }
  };

  // Save new PIN
  const handleSetNewPin = async (newPin: string) => {
    setCurrentPin(newPin);
    setIsPinEnabled(true);
    await storage.setPin(newPin);
    await storage.setPinEnabled(true);
    setIsPinSetupModal(false);
    Alert.alert('PIN Created', 'Security PIN successfully configured.');
  };

  // Logout
  const handleLogout = async () => {
    await storage.removeToken();
    setIsAuthenticated(false);
    setData(null);
    setIsProfileOpen(false);
  };

  // Loading Screen
  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading FinTracker Pro...</Text>
      </View>
    );
  }

  // Login Screen if not authenticated
  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.authContainer}>
        <StatusBar style="light" />
        <View style={styles.authCard}>
          <View style={styles.authLogoWrap}>
            <Text style={styles.authLogo}>⚡</Text>
          </View>
          <Text style={styles.authTitle}>FinTracker Pro</Text>
          <Text style={styles.authSub}>Native Personal Expense & Debt Manager</Text>

          <View style={styles.authInputWrap}>
            <Text style={styles.authInputLabel}>Email</Text>
            <TextInput
              style={styles.authInput}
              value={authEmail}
              onChangeText={setAuthEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </View>

          <View style={styles.authInputWrap}>
            <Text style={styles.authInputLabel}>Password</Text>
            <TextInput
              style={styles.authInput}
              value={authPassword}
              onChangeText={setAuthPassword}
              secureTextEntry
            />
          </View>

          <TouchableOpacity
            style={styles.authButton}
            onPress={handleLogin}
            disabled={isAuthSubmitting}
            activeOpacity={0.8}
          >
            {isAuthSubmitting ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.authButtonText}>Sign In / Continue</Text>
            )}
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // App PIN Lock Screen
  if (isLocked && currentPin) {
    return (
      <PinLockModal
        visible={true}
        correctPin={currentPin}
        onSuccess={() => setIsLocked(false)}
      />
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="light" />

        {/* Top Header */}
        <NativeHeader
          userEmail={data?.user?.email}
          isPinEnabled={isPinEnabled}
          onOpenProfile={() => setIsProfileOpen(true)}
          onOpenPinLock={() => setIsLocked(true)}
          isSyncing={isSyncing}
        />

        {/* Tab Screens */}
        <View style={styles.mainContent}>
          {data && (
            <>
              {activeTab === 'dashboard' && (
                <DashboardScreen
                  data={data}
                  refreshing={isSyncing}
                  onRefresh={() => loadDashboard()}
                  subscriptions={subscriptions}
                  onPayBill={handlePayBill}
                  onManageSubscriptions={() => setIsQuickAddOpen(true)}
                  onPressDeleteExpense={setExpenseToDelete}
                  onViewAllExpenses={() => setActiveTab('ledger')}
                  onOpenAccounts={() => setActiveTab('analytics')}
                  onOpenLoans={() => setActiveTab('loans')}
                />
              )}

              {activeTab === 'ledger' && (
                <ExpensesScreen
                  expenses={data.recentExpenses}
                  categories={data.categories}
                  refreshing={isSyncing}
                  onRefresh={() => loadDashboard()}
                  onPressDeleteExpense={setExpenseToDelete}
                />
              )}

              {activeTab === 'loans' && (
                <LoansScreen
                  loans={data.activeLoans}
                  bankAccounts={data.bankAccounts}
                  refreshing={isSyncing}
                  onRefresh={() => loadDashboard()}
                />
              )}

              {activeTab === 'analytics' && (
                <AnalyticsScreen
                  data={data}
                  refreshing={isSyncing}
                  onRefresh={() => loadDashboard()}
                />
              )}
            </>
          )}
        </View>

        {/* Bottom Navigation Dock with floating '+' button */}
        <BottomNavBar
          activeTab={activeTab}
          onChangeTab={setActiveTab}
          onOpenQuickAdd={() => setIsQuickAddOpen(true)}
        />

        {/* Quick Expense Modal (Single, Bulk, Bank SMS) */}
        {data && (
          <QuickExpenseModal
            visible={isQuickAddOpen}
            onClose={() => setIsQuickAddOpen(false)}
            categories={data.categories}
            paymentMethods={data.paymentMethods}
            bankAccounts={data.bankAccounts}
            onSubmitExpense={handleSubmitExpense}
            onBulkSubmitExpenses={handleBulkSubmitExpenses}
          />
        )}

        {/* Native Delete Confirmation Sheet */}
        <DeleteConfirmModal
          visible={Boolean(expenseToDelete)}
          expense={expenseToDelete}
          onClose={() => setExpenseToDelete(null)}
          onConfirmDelete={handleConfirmDelete}
        />

        {/* Profile & Security Settings Modal */}
        <ProfileModal
          visible={isProfileOpen}
          user={data?.user || null}
          onClose={() => setIsProfileOpen(false)}
          isPinEnabled={isPinEnabled}
          onTogglePin={handleTogglePin}
          onRequestSetPin={() => setIsPinSetupModal(true)}
          onLogout={handleLogout}
          onRefreshData={() => loadDashboard()}
        />

        {/* PIN Setup Modal */}
        <PinLockModal
          visible={isPinSetupModal}
          correctPin=""
          isSetupMode={true}
          onCancel={() => setIsPinSetupModal(false)}
          onSuccess={() => {}}
          onSetNewPin={handleSetNewPin}
        />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: Platform.OS === 'android' ? 24 : 0
  },
  mainContent: {
    flex: 1
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12
  },
  loadingText: {
    fontSize: 14,
    color: colors.textMuted,
    fontWeight: '600'
  },
  authContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  authCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 24,
    alignItems: 'center',
    gap: 12
  },
  authLogoWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primaryGlow,
    alignItems: 'center',
    justifyContent: 'center'
  },
  authLogo: {
    fontSize: 30
  },
  authTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.text
  },
  authSub: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    marginBottom: 8
  },
  authInputWrap: {
    width: '100%',
    gap: 4
  },
  authInputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary
  },
  authInput: {
    width: '100%',
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text
  },
  authButton: {
    width: '100%',
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 4
  },
  authButtonText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF'
  }
});
