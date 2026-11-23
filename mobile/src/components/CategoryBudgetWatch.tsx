import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Target } from 'lucide-react-native';
import { colors } from '../theme/colors';
import { formatINR } from '../services/currency';
import { CategoryBreakdown } from '../types';

interface Props {
  breakdown: CategoryBreakdown[];
  effectiveMonthlyBudget?: number;
}

export const CategoryBudgetWatch: React.FC<Props> = ({ breakdown, effectiveMonthlyBudget = 50000 }) => {
  if (!breakdown || breakdown.length === 0) return null;

  // Display top 3 categories
  const topCategories = breakdown.slice(0, 3);

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Target size={14} color={colors.info} />
          <Text style={styles.title}>CATEGORY BUDGET WATCH</Text>
        </View>
        <Text style={styles.subtitle}>Top Spends</Text>
      </View>

      <View style={styles.list}>
        {topCategories.map(cat => {
          const pct = Math.min(Math.round(cat.percentage || 0), 100);
          const barColor = pct > 40 ? colors.danger : pct > 25 ? colors.warning : colors.primary;

          return (
            <View key={cat.categoryId} style={styles.catItem}>
              <View style={styles.catHeader}>
                <View style={styles.catNameRow}>
                  <Text style={styles.catIcon}>{cat.categoryIcon || '💸'}</Text>
                  <Text style={styles.catName}>{cat.categoryName}</Text>
                </View>
                <View style={styles.catAmountRow}>
                  <Text style={styles.catAmount}>{formatINR(cat.totalSpent)}</Text>
                  <Text style={styles.catPct}>{pct}%</Text>
                </View>
              </View>

              <View style={styles.progressBarTrack}>
                <View style={[styles.progressBarFill, { width: `${pct}%`, backgroundColor: barColor }]} />
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginVertical: 6,
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 12
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  title: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.info,
    letterSpacing: 0.5
  },
  subtitle: {
    fontSize: 10,
    color: colors.textMuted,
    fontWeight: '600'
  },
  list: {
    gap: 10
  },
  catItem: {
    gap: 4
  },
  catHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  catNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  catIcon: {
    fontSize: 14
  },
  catName: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text
  },
  catAmountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  catAmount: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.text
  },
  catPct: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted
  },
  progressBarTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden'
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3
  }
});
