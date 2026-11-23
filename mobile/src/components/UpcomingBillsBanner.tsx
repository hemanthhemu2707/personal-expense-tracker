import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { Calendar, Check, ArrowRight } from 'lucide-react-native';
import { colors } from '../theme/colors';
import { formatINR } from '../services/currency';
import { haptics } from '../services/haptics';
import { RecurringSubscription } from '../types';

interface Props {
  subscriptions: RecurringSubscription[];
  onPayBill: (sub: RecurringSubscription) => void;
  onManageSubscriptions: () => void;
}

export const UpcomingBillsBanner: React.FC<Props> = ({
  subscriptions,
  onPayBill,
  onManageSubscriptions
}) => {
  if (!subscriptions || subscriptions.length === 0) return null;

  const currentDay = new Date().getDate();
  const currentMonthYear = new Date().toISOString().slice(0, 7);

  // Filter bills due within next 7 days or overdue this month
  const dueBills = subscriptions.filter(s => {
    const isPaid = s.lastPaidMonthYear === currentMonthYear;
    return !isPaid;
  });

  if (dueBills.length === 0) return null;

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Calendar size={14} color={colors.warning} />
          <Text style={styles.title}>UPCOMING BILLS ({dueBills.length})</Text>
        </View>
        <TouchableOpacity onPress={onManageSubscriptions} activeOpacity={0.7}>
          <Text style={styles.manageText}>View All</Text>
        </TouchableOpacity>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollList}>
        {dueBills.map(bill => {
          const daysLeft = bill.renewalDay - currentDay;
          const dueStatus = daysLeft < 0 ? 'Overdue' : daysLeft === 0 ? 'Due Today' : `Due in ${daysLeft}d`;

          return (
            <View key={bill.id} style={styles.billCard}>
              <View style={styles.billTop}>
                <Text style={styles.billIcon}>{bill.icon || '🔁'}</Text>
                <View style={styles.statusBadge}>
                  <Text style={[styles.statusText, daysLeft <= 0 ? styles.statusTextOverdue : null]}>
                    {dueStatus}
                  </Text>
                </View>
              </View>

              <Text style={styles.billName} numberOfLines={1}>{bill.name}</Text>
              <Text style={styles.billAmount}>{formatINR(bill.amount)}</Text>

              <TouchableOpacity
                style={styles.payButton}
                activeOpacity={0.7}
                onPress={() => {
                  haptics.medium();
                  onPayBill(bill);
                }}
              >
                <Check size={12} color="#FFFFFF" />
                <Text style={styles.payButtonText}>Pay & Deduct</Text>
              </TouchableOpacity>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginVertical: 6,
    backgroundColor: 'rgba(245, 158, 11, 0.08)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.25)',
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
    color: colors.warning,
    letterSpacing: 0.5
  },
  manageText: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '600'
  },
  scrollList: {
    gap: 8
  },
  billCard: {
    width: 140,
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 10
  },
  billTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6
  },
  billIcon: {
    fontSize: 18
  },
  statusBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6
  },
  statusText: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.textSecondary
  },
  statusTextOverdue: {
    color: colors.dangerLight
  },
  billName: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 2
  },
  billAmount: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primary,
    marginBottom: 8
  },
  payButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: 5
  },
  payButtonText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF'
  }
});
