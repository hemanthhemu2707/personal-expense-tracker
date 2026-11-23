import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  RefreshControl
} from 'react-native';
import { Search, X, Filter } from 'lucide-react-native';
import { colors } from '../theme/colors';
import { formatINR } from '../services/currency';
import { haptics } from '../services/haptics';
import { ExpenseListItem } from '../components/ExpenseListItem';
import { Expense, ExpenseCategory } from '../types';

interface Props {
  expenses: Expense[];
  categories: ExpenseCategory[];
  refreshing: boolean;
  onRefresh: () => void;
  onPressDeleteExpense: (expense: Expense) => void;
}

export const ExpensesScreen: React.FC<Props> = ({
  expenses,
  categories,
  refreshing,
  onRefresh,
  onPressDeleteExpense
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCatId, setSelectedCatId] = useState<number | null>(null);

  const filtered = expenses.filter(exp => {
    if (selectedCatId && exp.categoryId !== selectedCatId) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchDesc = (exp.description || '').toLowerCase().includes(q);
      const matchCat = (exp.categoryName || '').toLowerCase().includes(q);
      const matchBank = (exp.bankName || '').toLowerCase().includes(q);
      const matchAmt = exp.amount.toString().includes(q);
      if (!matchDesc && !matchCat && !matchBank && !matchAmt) return false;
    }
    return true;
  });

  const totalFiltered = filtered.reduce((acc, curr) => acc + curr.amount, 0);

  return (
    <View style={styles.container}>
      {/* Search Input */}
      <View style={styles.searchBarWrap}>
        <View style={styles.searchBar}>
          <Search size={16} color={colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search expenses, notes, banks, amount..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <X size={16} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Category Pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterScroll}
      >
        <TouchableOpacity
          style={[styles.filterChip, selectedCatId === null ? styles.filterChipActive : null]}
          onPress={() => {
            haptics.light();
            setSelectedCatId(null);
          }}
        >
          <Text style={[styles.filterChipText, selectedCatId === null ? styles.filterChipTextActive : null]}>
            All ({expenses.length})
          </Text>
        </TouchableOpacity>

        {categories.map(c => {
          const isSelected = selectedCatId === c.id;
          return (
            <TouchableOpacity
              key={c.id}
              style={[styles.filterChip, isSelected ? styles.filterChipActive : null]}
              onPress={() => {
                haptics.light();
                setSelectedCatId(isSelected ? null : c.id);
              }}
            >
              <Text style={styles.catIcon}>{c.icon || '💸'}</Text>
              <Text style={[styles.filterChipText, isSelected ? styles.filterChipTextActive : null]}>
                {c.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Summary Row */}
      <View style={styles.summaryBar}>
        <Text style={styles.summaryCount}>
          Showing {filtered.length} of {expenses.length} records
        </Text>
        <Text style={styles.summaryTotal}>Total: {formatINR(totalFiltered)}</Text>
      </View>

      {/* Expense List */}
      <ScrollView
        style={styles.list}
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
        {filtered.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No matching expense records found.</Text>
          </View>
        ) : (
          filtered.map(exp => (
            <ExpenseListItem
              key={exp.id}
              expense={exp}
              onPressDelete={onPressDeleteExpense}
            />
          ))
        )}

        <View style={{ height: 100 }} />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background
  },
  searchBarWrap: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingHorizontal: 12,
    paddingVertical: 8
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: colors.text
  },
  filterScroll: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    gap: 6
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  catIcon: {
    fontSize: 12
  },
  filterChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary
  },
  filterChipTextActive: {
    color: '#FFFFFF'
  },
  summaryBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 6
  },
  summaryCount: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '600'
  },
  summaryTotal: {
    fontSize: 12,
    color: colors.primaryLight,
    fontWeight: '800'
  },
  list: {
    flex: 1
  },
  emptyCard: {
    margin: 20,
    padding: 24,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    alignItems: 'center'
  },
  emptyText: {
    fontSize: 13,
    color: colors.textMuted
  }
});
