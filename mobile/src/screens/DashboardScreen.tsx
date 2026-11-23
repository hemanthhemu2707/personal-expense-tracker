import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity
} from 'react-native';
import { TrendingDown, Wallet, Building2, CreditCard, ChevronRight } from 'lucide-react-native';
import { colors } from '../theme/colors';
import { VibeBanner } from '../components/VibeBanner';
import { StatCard } from '../components/StatCard';
import { UpcomingBillsBanner } from '../components/UpcomingBillsBanner';
import { CategoryBudgetWatch } from '../components/CategoryBudgetWatch';
import { ExpenseListItem } from '../components/ExpenseListItem';
import { DashboardPayload, Expense, RecurringSubscription } from '../types';

interface Props {
  data: DashboardPayload;
  refreshing: boolean;
  onRefresh: () => void;
  subscriptions: RecurringSubscription[];
  onPayBill: (sub: RecurringSubscription) => void;
  onManageSubscriptions: () => void;
  onPressDeleteExpense: (expense: Expense) => void;
  onViewAllExpenses: () => void;
  onOpenAccounts: () => void;
  onOpenLoans: () => void;
}

export const DashboardScreen: React.FC<Props> = ({
  data,
  refreshing,
  onRefresh,
  subscriptions,
  onPayBill,
  onManageSubscriptions,
  onPressDeleteExpense,
  onViewAllExpenses,
  onOpenAccounts,
  onOpenLoans
}) => {
  const { metrics, recentExpenses } = data;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      {/* 1. Motivational / Regret Vibe Banner */}
      <VibeBanner metrics={metrics} />

      {/* 2. Key Financial Stats Grid */}
      <View style={styles.statGrid}>
        <StatCard
          title="Spent Today"
          amount={metrics.spentToday || 0}
          subtitle={`Daily Cap: ₹${Math.round(metrics.dailySpendingTarget || 0)}`}
          icon={<TrendingDown size={14} color={colors.primary} />}
          accentColor={colors.primary}
        />
        <StatCard
          title="Bank Balances"
          amount={metrics.currentTotalBankBalance || 0}
          subtitle={`${data.bankAccounts?.length || 0} active accounts`}
          icon={<Building2 size={14} color={colors.info} />}
          accentColor={colors.info}
          onPress={onOpenAccounts}
        />
        <StatCard
          title="Active Debt"
          amount={metrics.totalOutstandingDebt || 0}
          subtitle={`Monthly EMI: ₹${Math.round(metrics.totalMonthlyEMI || 0)}`}
          icon={<CreditCard size={14} color={colors.danger} />}
          accentColor={colors.danger}
          onPress={onOpenLoans}
        />
        <StatCard
          title="Net Worth"
          amount={metrics.netWorth || 0}
          subtitle="Assets minus debts"
          icon={<Wallet size={14} color={colors.warning} />}
          accentColor={colors.warning}
        />
      </View>

      {/* 3. Upcoming Bills Banner */}
      <UpcomingBillsBanner
        subscriptions={subscriptions}
        onPayBill={onPayBill}
        onManageSubscriptions={onManageSubscriptions}
      />

      {/* 4. Category Budget Watch */}
      <CategoryBudgetWatch
        breakdown={metrics.categoryBreakdown}
        effectiveMonthlyBudget={metrics.effectiveMonthlyBudget}
      />

      {/* 5. Recent Expenses List */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>RECENT EXPENSES</Text>
        <TouchableOpacity
          style={styles.viewAllRow}
          onPress={onViewAllExpenses}
          activeOpacity={0.7}
        >
          <Text style={styles.viewAllText}>View All ({recentExpenses.length})</Text>
          <ChevronRight size={14} color={colors.primaryLight} />
        </TouchableOpacity>
      </View>

      {recentExpenses.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No expenses logged today. Tap '+' below to add one!</Text>
        </View>
      ) : (
        recentExpenses.slice(0, 5).map(exp => (
          <ExpenseListItem
            key={exp.id}
            expense={exp}
            onPressDelete={onPressDeleteExpense}
          />
        ))
      )}

      {/* Bottom spacer for floating tab bar */}
      <View style={{ height: 90 }} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background
  },
  content: {
    paddingTop: 6
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    marginBottom: 6
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 6
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 0.6
  },
  viewAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2
  },
  viewAllText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primaryLight
  },
  emptyCard: {
    marginHorizontal: 16,
    padding: 20,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    alignItems: 'center'
  },
  emptyText: {
    fontSize: 12,
    color: colors.textMuted
  }
});
