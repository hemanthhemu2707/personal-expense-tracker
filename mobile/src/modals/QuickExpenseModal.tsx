import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { X, Zap, ListPlus, Smartphone, Check, Sparkles, AlertTriangle, Building2 } from 'lucide-react-native';
import { colors } from '../theme/colors';
import { formatINR } from '../services/currency';
import { haptics } from '../services/haptics';
import {
  predictCategory,
  parseBulkExpenseText,
  parseBankSmsNotification,
  ParsedBulkExpense,
  ParsedSmsExpense
} from '../services/smartCategorizer';
import { ExpenseCategory, PaymentMethod, BankAccount, CreateExpenseDTO } from '../types';

interface Props {
  visible: boolean;
  onClose: () => void;
  categories: ExpenseCategory[];
  paymentMethods: PaymentMethod[];
  bankAccounts: BankAccount[];
  onSubmitExpense: (dto: CreateExpenseDTO) => Promise<boolean>;
  onBulkSubmitExpenses: (items: CreateExpenseDTO[]) => Promise<boolean>;
}

export const QuickExpenseModal: React.FC<Props> = ({
  visible,
  onClose,
  categories,
  paymentMethods,
  bankAccounts,
  onSubmitExpense,
  onBulkSubmitExpenses
}) => {
  const [mode, setMode] = useState<'single' | 'bulk' | 'sms'>('single');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [expenseDate, setExpenseDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number>(1);
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState<number>(1);
  const [selectedBankId, setSelectedBankId] = useState<number | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Bulk state
  const [bulkText, setBulkText] = useState('');
  const [parsedBulkItems, setParsedBulkItems] = useState<ParsedBulkExpense[]>([]);

  // SMS state
  const [smsText, setSmsText] = useState('');
  const [parsedSms, setParsedSms] = useState<ParsedSmsExpense | null>(null);

  // Default bank account selection
  useEffect(() => {
    if (bankAccounts.length > 0 && !selectedBankId) {
      const primary = bankAccounts.find(b => b.isPrimary) || bankAccounts[0];
      setSelectedBankId(primary.id);
    }
  }, [bankAccounts]);

  // Bulk parse
  useEffect(() => {
    if (bulkText.trim()) {
      const items = parseBulkExpenseText(bulkText, categories, selectedCategoryId);
      setParsedBulkItems(items);
    } else {
      setParsedBulkItems([]);
    }
  }, [bulkText, categories, selectedCategoryId]);

  // SMS parse
  useEffect(() => {
    if (smsText.trim()) {
      const parsed = parseBankSmsNotification(smsText, categories, bankAccounts, selectedCategoryId);
      setParsedSms(parsed);
    } else {
      setParsedSms(null);
    }
  }, [smsText, categories, bankAccounts, selectedCategoryId]);

  const numAmount = parseFloat(amount) || 0;
  const isToday = expenseDate === new Date().toISOString().split('T')[0];

  const handleSingleSubmit = async () => {
    if (numAmount <= 0) return;
    setIsSubmitting(true);
    const success = await onSubmitExpense({
      amount: numAmount,
      categoryId: selectedCategoryId,
      paymentMethodId: selectedPaymentMethodId,
      bankAccountId: selectedBankId,
      expenseDate,
      description: description.trim()
    });
    setIsSubmitting(false);
    if (success) {
      haptics.success();
      setAmount('');
      setDescription('');
      onClose();
    }
  };

  const handleBulkSubmit = async () => {
    if (parsedBulkItems.length === 0) return;
    setIsSubmitting(true);
    const dtos: CreateExpenseDTO[] = parsedBulkItems.map(item => ({
      amount: item.amount,
      categoryId: item.categoryId,
      paymentMethodId: selectedPaymentMethodId,
      bankAccountId: selectedBankId,
      expenseDate,
      description: item.description
    }));
    const success = await onBulkSubmitExpenses(dtos);
    setIsSubmitting(false);
    if (success) {
      haptics.success();
      setBulkText('');
      setParsedBulkItems([]);
      onClose();
    }
  };

  const handleSmsSubmit = async () => {
    if (!parsedSms) return;
    setIsSubmitting(true);
    const success = await onSubmitExpense({
      amount: parsedSms.amount,
      categoryId: parsedSms.categoryId,
      paymentMethodId: selectedPaymentMethodId,
      bankAccountId: parsedSms.bankAccountId || selectedBankId,
      expenseDate: parsedSms.date || expenseDate,
      description: parsedSms.description
    });
    setIsSubmitting(false);
    if (success) {
      haptics.success();
      setSmsText('');
      setParsedSms(null);
      onClose();
    }
  };

  const bulkTotal = parsedBulkItems.reduce((acc, curr) => acc + curr.amount, 0);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.modalBackdrop}
      >
        <View style={styles.sheetContainer}>
          <View style={styles.dragHandle} />

          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerLeft}>
              <View style={styles.badgeWrap}>
                <Zap size={16} color="#FFFFFF" />
              </View>
              <View>
                <Text style={styles.headerTitle}>Log Daily Expense</Text>
                <Text style={styles.headerSub}>Instant deduction & ledger sync</Text>
              </View>
            </View>

            <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.7}>
              <X size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Segmented Mode Tabs */}
          <View style={styles.modeTabBar}>
            <TouchableOpacity
              style={[styles.modeTab, mode === 'single' ? styles.modeTabActive : null]}
              onPress={() => {
                haptics.light();
                setMode('single');
              }}
            >
              <Zap size={13} color={mode === 'single' ? '#000000' : colors.primary} />
              <Text style={[styles.modeTabText, mode === 'single' ? styles.modeTabTextActive : null]}>
                Single
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modeTab, mode === 'bulk' ? styles.modeTabActive : null]}
              onPress={() => {
                haptics.light();
                setMode('bulk');
              }}
            >
              <ListPlus size={13} color={mode === 'bulk' ? '#000000' : colors.info} />
              <Text style={[styles.modeTabText, mode === 'bulk' ? styles.modeTabTextActive : null]}>
                Bulk
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modeTab, mode === 'sms' ? styles.modeTabActive : null]}
              onPress={() => {
                haptics.light();
                setMode('sms');
              }}
            >
              <Smartphone size={13} color={mode === 'sms' ? '#000000' : colors.warning} />
              <Text style={[styles.modeTabText, mode === 'sms' ? styles.modeTabTextActive : null]}>
                Bank SMS
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scrollBody} showsVerticalScrollIndicator={false}>
            {/* SINGLE EXPENSE MODE */}
            {mode === 'single' && (
              <View style={styles.formGroup}>
                {/* Date Quick Switch */}
                <View style={styles.dateRow}>
                  <Text style={styles.dateLabel}>Date: {expenseDate}</Text>
                  <View style={styles.dateChips}>
                    <TouchableOpacity
                      style={[styles.dateChip, isToday ? styles.dateChipActive : null]}
                      onPress={() => {
                        haptics.light();
                        setExpenseDate(new Date().toISOString().split('T')[0]);
                      }}
                    >
                      <Text style={[styles.dateChipText, isToday ? styles.dateChipTextActive : null]}>
                        Today
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.dateChip, !isToday ? styles.dateChipActive : null]}
                      onPress={() => {
                        haptics.light();
                        const yday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
                        setExpenseDate(yday);
                      }}
                    >
                      <Text style={[styles.dateChipText, !isToday ? styles.dateChipTextActive : null]}>
                        Yesterday
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Amount Input */}
                <View style={styles.amountBox}>
                  <Text style={styles.currencySymbol}>₹</Text>
                  <TextInput
                    style={styles.amountInput}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={colors.textMuted}
                    value={amount}
                    onChangeText={setAmount}
                    autoFocus
                  />
                </View>

                {/* Amount Quick Increment Chips */}
                <View style={styles.quickChipRow}>
                  {[50, 100, 200, 500].map(inc => (
                    <TouchableOpacity
                      key={inc}
                      style={styles.quickChip}
                      onPress={() => {
                        haptics.light();
                        const cur = parseFloat(amount) || 0;
                        setAmount((cur + inc).toString());
                      }}
                    >
                      <Text style={styles.quickChipText}>+{inc}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Description Input */}
                <View style={styles.inputCard}>
                  <Text style={styles.fieldLabel}>DESCRIPTION / NOTE</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Swiggy, tea, petrol, grocery"
                    placeholderTextColor={colors.textMuted}
                    value={description}
                    onChangeText={text => {
                      setDescription(text);
                      // Auto-detect category from description
                      const predicted = predictCategory(text, categories, selectedCategoryId);
                      setSelectedCategoryId(predicted);
                    }}
                  />
                </View>

                {/* Category Grid */}
                <View style={styles.inputCard}>
                  <Text style={styles.fieldLabel}>CATEGORY</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catScroll}>
                    {categories.map(c => {
                      const isSelected = selectedCategoryId === c.id;
                      return (
                        <TouchableOpacity
                          key={c.id}
                          style={[styles.catChip, isSelected ? styles.catChipActive : null]}
                          onPress={() => {
                            haptics.light();
                            setSelectedCategoryId(c.id);
                          }}
                        >
                          <Text style={styles.catIcon}>{c.icon || '💸'}</Text>
                          <Text style={[styles.catName, isSelected ? styles.catNameActive : null]}>
                            {c.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>

                {/* Bank Account Selection */}
                {bankAccounts.length > 0 && (
                  <View style={styles.inputCard}>
                    <Text style={styles.fieldLabel}>DEDUCT FROM ACCOUNT</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catScroll}>
                      {bankAccounts.map(b => {
                        const isSelected = selectedBankId === b.id;
                        return (
                          <TouchableOpacity
                            key={b.id}
                            style={[styles.bankChip, isSelected ? styles.bankChipActive : null]}
                            onPress={() => {
                              haptics.light();
                              setSelectedBankId(b.id);
                            }}
                          >
                            <Building2 size={12} color={isSelected ? '#FFFFFF' : colors.infoLight} />
                            <Text style={[styles.bankName, isSelected ? styles.bankNameActive : null]}>
                              {b.bankName}
                            </Text>
                            <Text style={styles.bankBalance}>({formatINR(b.currentBalance)})</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                )}
              </View>
            )}

            {/* BULK SPEND NOTES MODE */}
            {mode === 'bulk' && (
              <View style={styles.formGroup}>
                <View style={styles.inputCard}>
                  <View style={styles.bulkHeader}>
                    <Text style={styles.fieldLabel}>PASTE DAILY SPEND NOTES</Text>
                    <View style={styles.autoTag}>
                      <Sparkles size={11} color={colors.primaryLight} />
                      <Text style={styles.autoTagText}>Auto-categorizes</Text>
                    </View>
                  </View>

                  <TextInput
                    style={styles.textArea}
                    multiline
                    numberOfLines={4}
                    placeholder={`17 - curd\n10 - lemon & coriander\n10 - banana\n70 - coconut water\n300 - petrol`}
                    placeholderTextColor={colors.textMuted}
                    value={bulkText}
                    onChangeText={setBulkText}
                  />
                </View>

                {parsedBulkItems.length > 0 && (
                  <View style={styles.parsedCard}>
                    <View style={styles.parsedHeader}>
                      <Text style={styles.parsedTitle}>
                        Detected Items ({parsedBulkItems.length})
                      </Text>
                      <Text style={styles.parsedTotal}>Total: {formatINR(bulkTotal)}</Text>
                    </View>

                    {parsedBulkItems.map(item => (
                      <View key={item.id} style={styles.parsedItemRow}>
                        <View style={styles.parsedItemLeft}>
                          <Text style={styles.catIcon}>{item.categoryIcon}</Text>
                          <Text style={styles.parsedItemDesc}>{item.description}</Text>
                          <Text style={styles.parsedItemCat}>({item.categoryName})</Text>
                        </View>
                        <Text style={styles.parsedItemAmount}>{formatINR(item.amount)}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}

            {/* 📲 BANK SMS & UPI PARSER MODE */}
            {mode === 'sms' && (
              <View style={styles.formGroup}>
                <View style={styles.inputCard}>
                  <Text style={styles.fieldLabel}>PASTE BANK SMS OR UPI NOTIFICATION</Text>
                  <TextInput
                    style={styles.textArea}
                    multiline
                    numberOfLines={4}
                    placeholder={`Paste any Bank SMS or UPI alert:\n"Alert: Rs 250.00 spent on HDFC Bank Card ending 1234 on 23-Nov at SWIGGY"\nor\n"Paid ₹70 to Coconut Shop via PhonePe from Canara Bank"`}
                    placeholderTextColor={colors.textMuted}
                    value={smsText}
                    onChangeText={setSmsText}
                  />

                  {/* Sample Chips */}
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sampleScroll}>
                    <TouchableOpacity
                      style={styles.sampleChip}
                      onPress={() => {
                        haptics.light();
                        setSmsText('Alert: Rs 180.00 debited from Canara Bank A/c ending 5678 to SWIGGY on 23-Nov-2026. Ref: 334455.');
                      }}
                    >
                      <Text style={styles.sampleChipText}>🍜 Swiggy ₹180</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.sampleChip}
                      onPress={() => {
                        haptics.light();
                        setSmsText('Paid Rs 70.00 to Coconut Vendor via PhonePe from HDFC Bank on 23-Nov-2026');
                      }}
                    >
                      <Text style={styles.sampleChipText}>🥥 Coconut ₹70</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.sampleChip}
                      onPress={() => {
                        haptics.light();
                        setSmsText('INR 300.00 spent on Indian Oil Petrol with SBI Card ending 9988');
                      }}
                    >
                      <Text style={styles.sampleChipText}>⛽ Petrol ₹300</Text>
                    </TouchableOpacity>
                  </ScrollView>
                </View>

                {parsedSms ? (
                  <View style={styles.smsSuccessCard}>
                    <View style={styles.smsSuccessTop}>
                      <View style={styles.smsBadge}>
                        <Check size={12} color={colors.primaryLight} />
                        <Text style={styles.smsBadgeText}>SMS Parsed Successfully</Text>
                      </View>
                      <Text style={styles.smsAmount}>{formatINR(parsedSms.amount)}</Text>
                    </View>

                    <View style={styles.smsDetailRow}>
                      <Text style={styles.smsDetailLabel}>Payee / Note:</Text>
                      <Text style={styles.smsDetailValue}>{parsedSms.description}</Text>
                    </View>
                    <View style={styles.smsDetailRow}>
                      <Text style={styles.smsDetailLabel}>Category:</Text>
                      <Text style={styles.smsDetailValue}>
                        {parsedSms.categoryIcon} {parsedSms.categoryName}
                      </Text>
                    </View>
                    {parsedSms.bankName && (
                      <View style={styles.smsDetailRow}>
                        <Text style={styles.smsDetailLabel}>Account:</Text>
                        <Text style={styles.smsDetailValue}>{parsedSms.bankName}</Text>
                      </View>
                    )}
                  </View>
                ) : smsText.trim() ? (
                  <View style={styles.smsErrorCard}>
                    <AlertTriangle size={14} color={colors.dangerLight} />
                    <Text style={styles.smsErrorText}>
                      Could not detect expense amount. Ensure text contains "Rs. XXX", "₹XXX" or "INR XXX".
                    </Text>
                  </View>
                ) : null}
              </View>
            )}
          </ScrollView>

          {/* Action Button Footer */}
          <View style={styles.footer}>
            {mode === 'single' && (
              <TouchableOpacity
                style={[styles.submitButton, numAmount <= 0 ? styles.submitButtonDisabled : null]}
                activeOpacity={0.8}
                disabled={numAmount <= 0 || isSubmitting}
                onPress={handleSingleSubmit}
              >
                <Check size={18} color="#FFFFFF" />
                <Text style={styles.submitButtonText}>
                  {isSubmitting ? 'Logging...' : numAmount > 0 ? `Log Expense (${formatINR(numAmount)})` : 'Enter Amount'}
                </Text>
              </TouchableOpacity>
            )}

            {mode === 'bulk' && (
              <TouchableOpacity
                style={[styles.submitButton, parsedBulkItems.length === 0 ? styles.submitButtonDisabled : null]}
                activeOpacity={0.8}
                disabled={parsedBulkItems.length === 0 || isSubmitting}
                onPress={handleBulkSubmit}
              >
                <Check size={18} color="#FFFFFF" />
                <Text style={styles.submitButtonText}>
                  {isSubmitting
                    ? 'Logging...'
                    : parsedBulkItems.length > 0
                    ? `Log All ${parsedBulkItems.length} Expenses (${formatINR(bulkTotal)})`
                    : 'Paste Notes Above'}
                </Text>
              </TouchableOpacity>
            )}

            {mode === 'sms' && (
              <TouchableOpacity
                style={[styles.submitButton, !parsedSms ? styles.submitButtonDisabled : null]}
                activeOpacity={0.8}
                disabled={!parsedSms || isSubmitting}
                onPress={handleSmsSubmit}
              >
                <Check size={18} color="#FFFFFF" />
                <Text style={styles.submitButtonText}>
                  {isSubmitting
                    ? 'Logging...'
                    : parsedSms
                    ? `Log Expense (${formatINR(parsedSms.amount)})`
                    : 'Paste Bank SMS Alert'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end'
  },
  sheetContainer: {
    backgroundColor: colors.backgroundElevated,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    maxHeight: '90%',
    paddingBottom: Platform.OS === 'ios' ? 32 : 16
  },
  dragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignSelf: 'center',
    marginTop: 8,
    marginBottom: 8
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 10
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  badgeWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center'
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text
  },
  headerSub: {
    fontSize: 11,
    color: colors.textMuted
  },
  closeBtn: {
    padding: 6
  },
  modeTabBar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 3
  },
  modeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    borderRadius: 9
  },
  modeTabActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3
  },
  modeTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary
  },
  modeTabTextActive: {
    color: '#000000'
  },
  scrollBody: {
    paddingHorizontal: 16
  },
  formGroup: {
    gap: 10
  },
  dateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.cardBorder
  },
  dateLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text
  },
  dateChips: {
    flexDirection: 'row',
    gap: 6
  },
  dateChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.06)'
  },
  dateChipActive: {
    backgroundColor: colors.primary
  },
  dateChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary
  },
  dateChipTextActive: {
    color: '#FFFFFF'
  },
  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingVertical: 14
  },
  currencySymbol: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.primary,
    marginRight: 6
  },
  amountInput: {
    fontSize: 34,
    fontWeight: '900',
    color: colors.text,
    minWidth: 80,
    textAlign: 'center'
  },
  quickChipRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8
  },
  quickChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.cardBorder
  },
  quickChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary
  },
  inputCard: {
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 12,
    gap: 6
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 0.5
  },
  textInput: {
    fontSize: 13,
    color: colors.text,
    paddingVertical: 4
  },
  textArea: {
    fontSize: 13,
    color: colors.text,
    minHeight: 80,
    textAlignVertical: 'top'
  },
  catScroll: {
    gap: 8,
    paddingVertical: 4
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colors.cardBorder
  },
  catChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  catIcon: {
    fontSize: 14
  },
  catName: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary
  },
  catNameActive: {
    color: '#FFFFFF'
  },
  bankChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colors.cardBorder
  },
  bankChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  bankName: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary
  },
  bankNameActive: {
    color: '#FFFFFF'
  },
  bankBalance: {
    fontSize: 10,
    color: colors.textMuted
  },
  bulkHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  autoTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primaryGlow,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6
  },
  autoTagText: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.primaryLight
  },
  parsedCard: {
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 12,
    gap: 6
  },
  parsedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4
  },
  parsedTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textMuted
  },
  parsedTotal: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primaryLight
  },
  parsedItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)'
  },
  parsedItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1
  },
  parsedItemDesc: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text
  },
  parsedItemCat: {
    fontSize: 10,
    color: colors.textMuted
  },
  parsedItemAmount: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primaryLight
  },
  sampleScroll: {
    gap: 6,
    marginTop: 6
  },
  sampleChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4
  },
  sampleChipText: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textSecondary
  },
  smsSuccessCard: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
    padding: 12,
    gap: 6
  },
  smsSuccessTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4
  },
  smsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4
  },
  smsBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primaryLight
  },
  smsAmount: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.primaryLight
  },
  smsDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  smsDetailLabel: {
    fontSize: 11,
    color: colors.textMuted
  },
  smsDetailValue: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text
  },
  smsErrorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.dangerGlow,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)'
  },
  smsErrorText: {
    fontSize: 11,
    color: colors.dangerLight,
    flex: 1
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: 14,
    paddingVertical: 14,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 4
  },
  submitButtonDisabled: {
    opacity: 0.5
  },
  submitButtonText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF'
  }
});
