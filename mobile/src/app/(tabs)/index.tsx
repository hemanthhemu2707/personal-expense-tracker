import React, { useRef, useState } from 'react';
import { View, Dimensions } from 'react-native';
import { BottomSheetModal } from '@gorhom/bottom-sheet';
import {
  Plus,
  Moon,
  Sun,
  Wallet,
  Landmark,
  CreditCard,
  PiggyBank,
  TrendingUp,
  Sparkles,
} from 'lucide-react-native';
import { createStyleSheet, useStyles } from 'react-native-unistyles';

import { ScreenContainer } from '../../components/ui/ScreenContainer';
import { AppText } from '../../components/ui/AppText';
import { BentoCard } from '../../components/ui/BentoCard';
import { PressableScale } from '../../components/ui/PressableScale';
import { SmartList } from '../../components/ui/SmartList';
import { AppBottomSheet } from '../../components/sheets/AppBottomSheet';
import { SkeletonCard } from '../../components/feedback/SkeletonCard';
import { Toast } from '../../components/feedback/Toast';
import { useDashboardData, ExpenseItem } from '../../features/dashboard/hooks/useDashboardData';
import { ActivitySheet } from '../../features/dashboard/components/ActivitySheet';
import { useAppStore } from '../../store/useAppStore';

const { width } = Dimensions.get('window');

export default function DashboardScreen() {
  const { styles, theme } = useStyles(stylesheet);
  const bottomSheetRef = useRef<BottomSheetModal>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const { data, isLoading, refetch, isRefetching, addExpense } = useDashboardData();
  const user = useAppStore((s) => s.user);
  const themePreference = useAppStore((s) => s.themePreference);
  const setThemePreference = useAppStore((s) => s.setThemePreference);

  const metrics = data?.metrics;
  const bankAccounts = data?.bankAccounts || [];
  const recentExpenses = data?.recentExpenses || [];

  const handleOpenSheet = () => {
    bottomSheetRef.current?.present();
  };

  const handleToggleTheme = () => {
    const next = theme.isDark ? 'light' : 'dark';
    setThemePreference(next);
  };

  const handleLogExpense = async (expenseData: any) => {
    await addExpense(expenseData);
    setToastMessage(`Logged ₹${expenseData.amount.toLocaleString('en-IN')} for ${expenseData.description}`);
  };

  const renderExpenseItem = ({ item }: { item: ExpenseItem }) => (
    <BentoCard variant="interactive" style={styles.expenseItemCard}>
      <View style={styles.expenseRow}>
        <View style={styles.categoryIconCircle}>
          <AppText style={styles.iconText}>{item.categoryIcon || '📦'}</AppText>
        </View>

        <View style={styles.expenseInfo}>
          <AppText variant="body" bold numberOfLines={1}>
            {item.description}
          </AppText>
          <AppText variant="caption" color="muted">
            {item.categoryName} • {item.paymentMethodName}
            {item.bankName ? ` • ${item.bankName}` : ''}
          </AppText>
        </View>

        <View style={styles.expenseAmountWrapper}>
          <AppText variant="metric" numeric bold color="primary">
            ₹{item.amount.toLocaleString('en-IN')}
          </AppText>
        </View>
      </View>
    </BentoCard>
  );

  return (
    <ScreenContainer
      scrollable
      refreshing={isRefetching}
      onRefresh={refetch}
      contentContainerStyle={styles.scrollContent}
    >
      {toastMessage && (
        <Toast
          message={toastMessage}
          type="success"
          onDismiss={() => setToastMessage(null)}
        />
      )}

      {/* 1. Header Bar with Greeting & Zero-Runtime Theme Toggle */}
      <View style={styles.headerBar}>
        <View>
          <AppText variant="caption" color="muted">
            Welcome Back
          </AppText>
          <AppText variant="title" bold>
            {user?.name || 'Personal Tracker'}
          </AppText>
        </View>

        <PressableScale onPress={handleToggleTheme} style={styles.themeToggleBtn}>
          {theme.isDark ? (
            <Sun size={18} color={theme.colors.accentPrimary} />
          ) : (
            <Moon size={18} color={theme.colors.accentPrimary} />
          )}
        </PressableScale>
      </View>

      {/* 2. Bento Daily Vibe & Target Banner */}
      {isLoading ? (
        <SkeletonCard height={140} style={styles.sectionMargin} />
      ) : (
        <BentoCard variant="elevated" style={styles.vibeCard}>
          <View style={styles.vibeHeader}>
            <View style={styles.vibeBadge}>
              <Sparkles size={14} color={theme.colors.success} />
              <AppText variant="caption" bold color="success" style={styles.vibeBadgeText}>
                {metrics?.vibe?.level?.replace('_', ' ') || 'ACTIVE TARGET'}
              </AppText>
            </View>
            <AppText variant="caption" color="muted">
              {metrics?.remainingDaysToSalary || 0}d to Payday
            </AppText>
          </View>

          <AppText variant="title" bold style={styles.vibeTitle}>
            {metrics?.vibe?.title || 'Disciplined & Crushing It!'}
          </AppText>
          <AppText variant="caption" color="secondary" style={styles.vibeSubtitle}>
            {metrics?.vibe?.subtitle || "You're under today's target"}
          </AppText>

          {/* Runway Stats */}
          <View style={styles.runwayRow}>
            <View style={styles.runwayChip}>
              <AppText variant="caption" color="muted">
                Today Spent
              </AppText>
              <AppText variant="metric" numeric bold color="primary">
                ₹{(metrics?.spentToday || 0).toLocaleString('en-IN')}
              </AppText>
            </View>
            <View style={styles.runwayChip}>
              <AppText variant="caption" color="muted">
                Daily Runway
              </AppText>
              <AppText variant="metric" numeric bold color="accent">
                ₹{(metrics?.dailySalaryRunway || 0).toLocaleString('en-IN')}/d
              </AppText>
            </View>
          </View>
        </BentoCard>
      )}

      {/* 3. Primary 4 Bento Metrics Grid */}
      <View style={styles.metricsGrid}>
        {/* Inflow */}
        <BentoCard style={styles.gridCard}>
          <View style={styles.gridIconRow}>
            <AppText variant="caption" color="muted">
              Monthly Inflow
            </AppText>
            <Wallet size={16} color={theme.colors.accentPrimary} />
          </View>
          <AppText variant="metric" numeric bold color="primary">
            ₹{(metrics?.monthlyIncome || 0).toLocaleString('en-IN')}
          </AppText>
          <AppText variant="caption" color="muted">
            Net salary credited
          </AppText>
        </BentoCard>

        {/* Commitments & Debt */}
        <BentoCard style={styles.gridCard}>
          <View style={styles.gridIconRow}>
            <AppText variant="caption" color="muted">
              Fixed EMIs
            </AppText>
            <Landmark size={16} color={theme.colors.danger} />
          </View>
          <AppText variant="metric" numeric bold color="danger">
            ₹{(metrics?.fixedMonthlyCommitments || 0).toLocaleString('en-IN')}
          </AppText>
          <AppText variant="caption" color="muted">
            Committed loans & rent
          </AppText>
        </BentoCard>

        {/* Variable Spend */}
        <BentoCard style={styles.gridCard}>
          <View style={styles.gridIconRow}>
            <AppText variant="caption" color="muted">
              Cycle Spend
            </AppText>
            <CreditCard size={16} color={theme.colors.warning} />
          </View>
          <AppText variant="metric" numeric bold color="warning">
            ₹{(metrics?.spentThisMonth || 0).toLocaleString('en-IN')}
          </AppText>
          <AppText variant="caption" color="muted">
            Variable expenses
          </AppText>
        </BentoCard>

        {/* Safe-to-Spend */}
        <BentoCard style={styles.gridCard}>
          <View style={styles.gridIconRow}>
            <AppText variant="caption" color="muted">
              Safe to Spend
            </AppText>
            <PiggyBank size={16} color={theme.colors.success} />
          </View>
          <AppText variant="metric" numeric bold color="success">
            ₹{(metrics?.safeToSpendMonth || 0).toLocaleString('en-IN')}
          </AppText>
          <AppText variant="caption" color="muted">
            Remaining uncommitted
          </AppText>
        </BentoCard>
      </View>

      {/* 4. Liquid Bank Reserves Bento Card */}
      <BentoCard style={styles.sectionMargin}>
        <View style={styles.bankHeader}>
          <View>
            <AppText variant="body" bold>
              Liquid Accounts & Cash
            </AppText>
            <AppText variant="caption" color="muted">
              Total reserves: ₹{(metrics?.totalLiquid || 0).toLocaleString('en-IN')}
            </AppText>
          </View>
          <TrendingUp size={18} color={theme.colors.success} />
        </View>

        <View style={styles.bankAccountsRow}>
          {bankAccounts.map((acc) => (
            <View key={acc.id} style={styles.bankAccountPill}>
              <AppText variant="caption" color="secondary" bold>
                {acc.bankName}
              </AppText>
              <AppText variant="metric" numeric bold style={styles.bankAccountBalance}>
                ₹{acc.currentBalance.toLocaleString('en-IN')}
              </AppText>
              <AppText variant="caption" color="muted" style={styles.accountNumberText}>
                {acc.accountNumberMasked}
              </AppText>
            </View>
          ))}
        </View>
      </BentoCard>

      {/* 5. Recent Activity Feed Header & FlashList */}
      <View style={styles.recentHeader}>
        <AppText variant="title" bold>
          Recent Transactions
        </AppText>
        <PressableScale onPress={handleOpenSheet} style={styles.quickAddPill}>
          <Plus size={14} color={theme.colors.accentText} />
          <AppText variant="caption" color="inverse" bold>
            Log Spend
          </AppText>
        </PressableScale>
      </View>

      <SmartList
        data={recentExpenses}
        renderItem={renderExpenseItem}
        keyExtractor={(item) => item.id.toString()}
        isLoading={isLoading}
        renderSkeleton={() => <SkeletonCard height={68} />}
        emptyTitle="No expenses recorded"
        emptySubtitle="Tap 'Log Spend' to record your first transaction."
        contentContainerStyle={styles.listContent}
      />

      {/* 6. Interactive Modal Bottom Sheet */}
      <AppBottomSheet ref={bottomSheetRef}>
        <ActivitySheet
          bankAccounts={bankAccounts}
          onSubmit={handleLogExpense}
          onClose={() => bottomSheetRef.current?.dismiss()}
        />
      </AppBottomSheet>
    </ScreenContainer>
  );
}

const stylesheet = createStyleSheet((theme) => ({
  scrollContent: {
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.sm,
    paddingBottom: 100, // Clearance for floating tab bar
  },
  headerBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  themeToggleBtn: {
    width: 40,
    height: 40,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.borderHairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionMargin: {
    marginBottom: theme.spacing.md,
  },
  vibeCard: {
    marginBottom: theme.spacing.md,
    borderLeftWidth: 4,
    borderLeftColor: theme.colors.success,
  },
  vibeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.xs,
  },
  vibeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    backgroundColor: theme.isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.1)',
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.radii.full,
  },
  vibeBadgeText: {
    fontSize: 10,
    letterSpacing: 0.5,
  },
  vibeTitle: {
    marginTop: theme.spacing.xs,
  },
  vibeSubtitle: {
    marginTop: 2,
  },
  runwayRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderHairline,
  },
  runwayChip: {
    flex: 1,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  gridCard: {
    width: (width - 32 - 8) / 2, // 2-column Bento
    padding: theme.spacing.md,
  },
  gridIconRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.xs,
  },
  bankHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  bankAccountsRow: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
  },
  bankAccountPill: {
    flex: 1,
    padding: theme.spacing.sm,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.borderHairline,
  },
  bankAccountBalance: {
    marginVertical: 2,
  },
  accountNumberText: {
    fontSize: 10,
  },
  recentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  quickAddPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.accentPrimary,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 6,
    borderRadius: theme.radii.full,
  },
  listContent: {
    paddingBottom: theme.spacing.md,
  },
  expenseItemCard: {
    padding: theme.spacing.sm,
  },
  expenseRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  categoryIconCircle: {
    width: 38,
    height: 38,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: theme.spacing.sm,
  },
  iconText: {
    fontSize: 18,
  },
  expenseInfo: {
    flex: 1,
  },
  expenseAmountWrapper: {
    marginLeft: theme.spacing.sm,
    alignItems: 'flex-end',
  },
}));
