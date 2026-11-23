import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Trash2, Building2 } from 'lucide-react-native';
import { colors } from '../theme/colors';
import { formatINR, formatDateIndian } from '../services/currency';
import { haptics } from '../services/haptics';
import { Expense } from '../types';

interface Props {
  expense: Expense;
  onPressDelete?: (expense: Expense) => void;
}

export const ExpenseListItem: React.FC<Props> = ({ expense, onPressDelete }) => {
  return (
    <View style={styles.card}>
      <View style={styles.leftCol}>
        <View style={styles.iconWrap}>
          <Text style={styles.icon}>{expense.categoryIcon || '💸'}</Text>
        </View>

        <View style={styles.infoCol}>
          <Text style={styles.description} numberOfLines={1}>
            {expense.description || expense.categoryName || 'Expense'}
          </Text>

          <View style={styles.metaRow}>
            <Text style={styles.dateText}>{formatDateIndian(expense.expenseDate)}</Text>
            
            {expense.bankName && (
              <View style={styles.bankBadge}>
                <Building2 size={9} color={colors.infoLight} />
                <Text style={styles.bankText}>{expense.bankName}</Text>
              </View>
            )}

            {expense.paymentMethodName && (
              <View style={styles.methodBadge}>
                <Text style={styles.methodText}>{expense.paymentMethodName}</Text>
              </View>
            )}
          </View>
        </View>
      </View>

      <View style={styles.rightCol}>
        <Text style={styles.amount}>-{formatINR(expense.amount)}</Text>

        {onPressDelete && (
          <TouchableOpacity
            style={styles.deleteBtn}
            activeOpacity={0.6}
            onPress={() => {
              haptics.medium();
              onPressDelete(expense);
            }}
          >
            <Trash2 size={13} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 10,
    marginVertical: 4,
    marginHorizontal: 16
  },
  leftCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  icon: {
    fontSize: 18
  },
  infoCol: {
    flex: 1,
    gap: 2
  },
  description: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  dateText: {
    fontSize: 10,
    color: colors.textMuted,
    fontWeight: '600'
  },
  bankBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(14, 165, 233, 0.12)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4
  },
  bankText: {
    fontSize: 9,
    color: colors.infoLight,
    fontWeight: '600'
  },
  methodBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4
  },
  methodText: {
    fontSize: 9,
    color: colors.textSecondary,
    fontWeight: '600'
  },
  rightCol: {
    alignItems: 'flex-end',
    gap: 4
  },
  amount: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary
  },
  deleteBtn: {
    padding: 4
  }
});
