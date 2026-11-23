import React, { useState } from 'react';
import { View, ScrollView } from 'react-native';
import { createStyleSheet, useStyles } from 'react-native-unistyles';
import { AppText } from '../../../components/ui/AppText';
import { AppInput } from '../../../components/ui/AppInput';
import { AppButton } from '../../../components/ui/AppButton';
import { PressableScale } from '../../../components/ui/PressableScale';
import { BankAccount } from '../hooks/useDashboardData';

const CATEGORIES = [
  { id: 1, name: 'Food & Dining', icon: '☕' },
  { id: 2, name: 'Grocery', icon: '🛒' },
  { id: 3, name: 'Shopping', icon: '🛍️' },
  { id: 4, name: 'Fuel & Transit', icon: '⛽' },
  { id: 5, name: 'Utilities & Bills', icon: '⚡' },
  { id: 6, name: 'Entertainment', icon: '🎬' },
];

export interface ActivitySheetProps {
  bankAccounts: BankAccount[];
  onSubmit: (data: {
    amount: number;
    description: string;
    categoryId: number;
    categoryName: string;
    categoryIcon: string;
    bankAccountId: number;
    bankName: string;
    expenseDate: string;
    paymentMethodName: string;
  }) => Promise<void>;
  onClose: () => void;
}

export const ActivitySheet: React.FC<ActivitySheetProps> = ({
  bankAccounts,
  onSubmit,
  onClose,
}) => {
  const { styles, theme } = useStyles(stylesheet);
  const [amountStr, setAmountStr] = useState('');
  const [description, setDescription] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<number>(1);
  const [selectedBankId, setSelectedBankId] = useState<number>(bankAccounts[0]?.id || 1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    const amount = parseFloat(amountStr);
    if (isNaN(amount) || amount <= 0) {
      setError('Please enter a valid amount');
      return;
    }

    const cat = CATEGORIES.find((c) => c.id === selectedCategoryId) || CATEGORIES[0];
    const bank = bankAccounts.find((b) => b.id === selectedBankId) || bankAccounts[0];

    try {
      setIsSubmitting(true);
      setError(null);
      await onSubmit({
        amount,
        description: description.trim() || cat.name,
        categoryId: cat.id,
        categoryName: cat.name,
        categoryIcon: cat.icon,
        bankAccountId: bank?.id,
        bankName: bank?.bankName,
        expenseDate: new Date().toISOString().split('T')[0],
        paymentMethodName: 'UPI',
      });
      onClose();
    } catch (e) {
      setError('Failed to record transaction');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <AppText variant="title" bold>
          Record Expense
        </AppText>
        <AppText variant="caption" color="muted">
          Instant optimistic balance deduction
        </AppText>
      </View>

      {/* Amount Input */}
      <AppInput
        label="Amount (₹)"
        placeholder="0.00"
        keyboardType="numeric"
        value={amountStr}
        onChangeText={(val) => {
          setAmountStr(val);
          if (error) setError(null);
        }}
        error={error || undefined}
        leftElement={
          <AppText variant="title" bold color="accent">
            ₹
          </AppText>
        }
      />

      {/* Description Input */}
      <AppInput
        label="What was this for?"
        placeholder="e.g. Filter coffee, Lunch with team"
        value={description}
        onChangeText={setDescription}
      />

      {/* Category Chips */}
      <View style={styles.section}>
        <AppText variant="caption" color="secondary" style={styles.sectionLabel}>
          Category
        </AppText>
        <View style={styles.chipsWrap}>
          {CATEGORIES.map((cat) => {
            const isSelected = cat.id === selectedCategoryId;
            return (
              <PressableScale
                key={cat.id}
                onPress={() => setSelectedCategoryId(cat.id)}
                style={[styles.chip, isSelected && styles.chipActive]}
              >
                <AppText variant="caption" style={styles.chipText}>
                  {cat.icon} {cat.name}
                </AppText>
              </PressableScale>
            );
          })}
        </View>
      </View>

      {/* Bank Account Selection */}
      <View style={styles.section}>
        <AppText variant="caption" color="secondary" style={styles.sectionLabel}>
          Deduct from Account
        </AppText>
        <View style={styles.chipsWrap}>
          {bankAccounts.map((bank) => {
            const isSelected = bank.id === selectedBankId;
            return (
              <PressableScale
                key={bank.id}
                onPress={() => setSelectedBankId(bank.id)}
                style={[styles.chip, isSelected && styles.chipActive]}
              >
                <AppText variant="caption" style={styles.chipText}>
                  🏦 {bank.bankName} (₹{bank.currentBalance.toLocaleString('en-IN')})
                </AppText>
              </PressableScale>
            );
          })}
        </View>
      </View>

      {/* Submit Button */}
      <AppButton
        label="Confirm & Deduct"
        variant="primary"
        isLoading={isSubmitting}
        onPress={handleSubmit}
        style={styles.submitBtn}
      />
    </ScrollView>
  );
};

const stylesheet = createStyleSheet((theme) => ({
  container: {
    paddingBottom: theme.spacing.lg,
  },
  header: {
    marginBottom: theme.spacing.md,
  },
  section: {
    marginBottom: theme.spacing.md,
  },
  sectionLabel: {
    marginBottom: theme.spacing.xs,
    fontWeight: theme.typography.weights.medium,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
  },
  chip: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.borderHairline,
  },
  chipActive: {
    backgroundColor: theme.isDark ? theme.colors.accentPrimary : theme.colors.surfaceCard,
    borderColor: theme.colors.accentPrimary,
  },
  chipText: {
    fontWeight: theme.typography.weights.medium,
  },
  submitBtn: {
    marginTop: theme.spacing.sm,
  },
}));
