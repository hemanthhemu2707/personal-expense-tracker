import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Sparkles, AlertTriangle, TrendingUp, Compass } from 'lucide-react-native';
import { colors } from '../theme/colors';
import { formatINR } from '../services/currency';
import { DashboardMetrics } from '../types';

interface Props {
  metrics: DashboardMetrics;
}

export const VibeBanner: React.FC<Props> = ({ metrics }) => {
  const isOver = metrics.todayBudgetStatus === 'OVER';
  const target = metrics.dailySpendingTarget || 0;
  const spent = metrics.spentToday || 0;
  const variance = Math.abs(metrics.todayVariance || (target - spent));
  const runway = metrics.budgetRunwayDays || 0;
  const safeDaily = metrics.safeDailySpendRemaining || 0;

  const gradientColors: [string, string] = isOver
    ? ['rgba(239, 68, 68, 0.22)', 'rgba(15, 23, 42, 0.7)']
    : ['rgba(16, 185, 129, 0.22)', 'rgba(15, 23, 42, 0.7)'];

  const borderColor = isOver ? 'rgba(239, 68, 68, 0.4)' : 'rgba(16, 185, 129, 0.4)';

  return (
    <LinearGradient
      colors={gradientColors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.container, { borderColor }]}
    >
      <View style={styles.topRow}>
        <View style={styles.badgeRow}>
          {isOver ? (
            <AlertTriangle size={14} color={colors.dangerLight} />
          ) : (
            <Sparkles size={14} color={colors.primaryLight} />
          )}
          <Text style={[styles.badgeText, { color: isOver ? colors.dangerLight : colors.primaryLight }]}>
            {isOver ? 'DAILY BUDGET EXCEEDED' : 'DISCIPLINED & ON TRACK'}
          </Text>
        </View>

        <Text style={[styles.varianceText, { color: isOver ? colors.dangerLight : colors.primaryLight }]}>
          {isOver ? `+${formatINR(variance)} Over` : `${formatINR(variance)} Left`}
        </Text>
      </View>

      <View style={styles.metricsRow}>
        <View style={styles.metricItem}>
          <Text style={styles.metricLabel}>Daily Target</Text>
          <Text style={styles.metricValue}>{formatINR(target)}</Text>
        </View>

        <View style={styles.divider} />

        <View style={styles.metricItem}>
          <Text style={styles.metricLabel}>Spent Today</Text>
          <Text style={[styles.metricValue, { color: isOver ? colors.dangerLight : colors.text }]}>
            {formatINR(spent)}
          </Text>
        </View>

        <View style={styles.divider} />

        <View style={styles.metricItem}>
          <Text style={styles.metricLabel}>Safe Daily</Text>
          <Text style={[styles.metricValue, { color: colors.primaryLight }]}>
            {formatINR(safeDaily)}
          </Text>
        </View>
      </View>

      <View style={styles.chipsRow}>
        <View style={styles.chip}>
          <Compass size={11} color={colors.textSecondary} />
          <Text style={styles.chipText}>Runway: {runway} days remaining</Text>
        </View>
        <View style={styles.chip}>
          <TrendingUp size={11} color={colors.infoLight} />
          <Text style={styles.chipText}>Month: {metrics.budgetSpentPercent || 0}% used</Text>
        </View>
      </View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    marginHorizontal: 16,
    marginVertical: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5
  },
  varianceText: {
    fontSize: 12,
    fontWeight: '800'
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 6,
    marginBottom: 10
  },
  metricItem: {
    alignItems: 'center',
    flex: 1
  },
  metricLabel: {
    fontSize: 10,
    color: colors.textMuted,
    fontWeight: '600',
    marginBottom: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.3
  },
  metricValue: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.text
  },
  divider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.1)'
  },
  chipsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    flex: 1
  },
  chipText: {
    fontSize: 10,
    color: colors.textSecondary,
    fontWeight: '600'
  }
});
