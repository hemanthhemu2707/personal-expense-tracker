import React from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { Award, TrendingUp, PieChart, ShieldCheck } from 'lucide-react-native';
import { colors } from '../theme/colors';
import { formatINR } from '../services/currency';
import { DashboardPayload } from '../types';

interface Props {
  data: DashboardPayload;
  refreshing: boolean;
  onRefresh: () => void;
}

export const AnalyticsScreen: React.FC<Props> = ({ data, refreshing, onRefresh }) => {
  const { metrics } = data;
  const score = metrics.healthScore || 85;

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
      {/* Financial Health Score Card */}
      <View style={styles.scoreCard}>
        <View style={styles.scoreBadge}>
          <ShieldCheck size={28} color={colors.primaryLight} />
        </View>

        <Text style={styles.scoreNumber}>{score}/100</Text>
        <Text style={styles.scoreTitle}>Financial Health Score</Text>
        <Text style={styles.scoreSub}>
          {score >= 80
            ? 'Excellent! Low debt ratio, disciplined daily spending & healthy runway.'
            : 'Moderate. Keep daily spends within target to boost your savings rate.'}
        </Text>
      </View>

      {/* Burn Rate & Runway Overview */}
      <View style={styles.burnGrid}>
        <View style={styles.burnCard}>
          <Text style={styles.burnLabel}>Effective Budget</Text>
          <Text style={styles.burnVal}>{formatINR(metrics.effectiveMonthlyBudget)}</Text>
        </View>
        <View style={styles.burnCard}>
          <Text style={styles.burnLabel}>Spent So Far</Text>
          <Text style={[styles.burnVal, { color: colors.dangerLight }]}>
            {formatINR(metrics.spentSoFarThisMonth)}
          </Text>
        </View>
        <View style={styles.burnCard}>
          <Text style={styles.burnLabel}>Remaining Budget</Text>
          <Text style={[styles.burnVal, { color: colors.primaryLight }]}>
            {formatINR(metrics.remainingMonthlyBudget)}
          </Text>
        </View>
        <View style={styles.burnCard}>
          <Text style={styles.burnLabel}>Runway Days</Text>
          <Text style={[styles.burnVal, { color: colors.infoLight }]}>
            {metrics.budgetRunwayDays} Days
          </Text>
        </View>
      </View>

      {/* Category Breakdown */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>SPENDING BREAKDOWN</Text>
      </View>

      <View style={styles.catCard}>
        {metrics.categoryBreakdown.map(cat => {
          const pct = Math.min(100, Math.round(cat.percentage || 0));
          return (
            <View key={cat.categoryId} style={styles.catRow}>
              <View style={styles.catLeft}>
                <Text style={styles.catEmoji}>{cat.categoryIcon || '💸'}</Text>
                <View>
                  <Text style={styles.catName}>{cat.categoryName}</Text>
                  <Text style={styles.catCount}>{cat.transactionCount} transactions</Text>
                </View>
              </View>

              <View style={styles.catRight}>
                <Text style={styles.catAmount}>{formatINR(cat.totalSpent)}</Text>
                <Text style={styles.catPct}>{pct}%</Text>
              </View>
            </View>
          );
        })}
      </View>

      <View style={{ height: 100 }} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background
  },
  content: {
    padding: 16
  },
  scoreCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 20,
    alignItems: 'center',
    marginBottom: 12
  },
  scoreBadge: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.primaryGlow,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8
  },
  scoreNumber: {
    fontSize: 32,
    fontWeight: '900',
    color: colors.primaryLight,
    letterSpacing: -0.5
  },
  scoreTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.text,
    marginTop: 2
  },
  scoreSub: {
    fontSize: 11,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 16
  },
  burnGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14
  },
  burnCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 12
  },
  burnLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    marginBottom: 4
  },
  burnVal: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text
  },
  sectionHeader: {
    marginBottom: 8
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 0.5
  },
  catCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 12,
    gap: 12
  },
  catRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  catLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  catEmoji: {
    fontSize: 20
  },
  catName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text
  },
  catCount: {
    fontSize: 10,
    color: colors.textMuted
  },
  catRight: {
    alignItems: 'flex-end'
  },
  catAmount: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.text
  },
  catPct: {
    fontSize: 10,
    color: colors.textMuted,
    fontWeight: '600'
  }
});
