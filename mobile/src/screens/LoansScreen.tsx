import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Modal,
  TextInput,
  Alert
} from 'react-native';
import { CreditCard, Landmark, Plus, Check, X } from 'lucide-react-native';
import { colors } from '../theme/colors';
import { formatINR } from '../services/currency';
import { haptics } from '../services/haptics';
import { api } from '../services/api';
import { Loan, BankAccount } from '../types';

interface Props {
  loans: Loan[];
  bankAccounts: BankAccount[];
  refreshing: boolean;
  onRefresh: () => void;
}

export const LoansScreen: React.FC<Props> = ({
  loans,
  bankAccounts,
  refreshing,
  onRefresh
}) => {
  const [selectedLoan, setSelectedLoan] = useState<Loan | null>(null);
  const [payModalVisible, setPayModalVisible] = useState(false);
  const [repaymentAmount, setRepaymentAmount] = useState('');
  const [selectedBankId, setSelectedBankId] = useState<number | undefined>(
    bankAccounts[0]?.id
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const totalOutstanding = loans.reduce((acc, curr) => acc + (curr.currentOutstanding || 0), 0);
  const totalMonthlyEMI = loans.reduce((acc, curr) => acc + (curr.monthlyEMI || 0), 0);

  const handleOpenPayModal = (loan: Loan) => {
    haptics.light();
    setSelectedLoan(loan);
    setRepaymentAmount(loan.monthlyEMI ? loan.monthlyEMI.toString() : '');
    setPayModalVisible(true);
  };

  const handleLogRepayment = async () => {
    if (!selectedLoan) return;
    const amount = parseFloat(repaymentAmount);
    if (isNaN(amount) || amount <= 0) return;

    setIsSubmitting(true);
    try {
      await api.logLoanRepayment({
        loanId: selectedLoan.id,
        paymentDate: new Date().toISOString().split('T')[0],
        totalPaid: amount,
        repaymentType: 'Monthly EMI',
        bankAccountId: selectedBankId,
        notes: `EMI Repayment for ${selectedLoan.loanName}`
      });
      haptics.success();
      setPayModalVisible(false);
      onRefresh();
      Alert.alert('Success', `Repayment of ${formatINR(amount)} logged!`);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not log repayment');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Top Summary Card */}
      <View style={styles.summaryCard}>
        <View style={styles.summaryCol}>
          <Text style={styles.summaryLabel}>Total Outstanding</Text>
          <Text style={styles.summaryDebt}>{formatINR(totalOutstanding)}</Text>
        </View>

        <View style={styles.summaryDivider} />

        <View style={styles.summaryCol}>
          <Text style={styles.summaryLabel}>Monthly EMI</Text>
          <Text style={styles.summaryEmi}>{formatINR(totalMonthlyEMI)}</Text>
        </View>
      </View>

      {/* Loans List */}
      <ScrollView
        style={styles.scrollList}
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
        {loans.length === 0 ? (
          <View style={styles.emptyCard}>
            <Landmark size={32} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>Zero Outstanding Debts</Text>
            <Text style={styles.emptySub}>You are completely debt-free!</Text>
          </View>
        ) : (
          loans.map(loan => {
            const original = loan.originalPrincipal || loan.currentOutstanding || 1;
            const current = loan.currentOutstanding || 0;
            const paid = Math.max(0, original - current);
            const progress = Math.min(100, Math.round((paid / original) * 100));

            return (
              <View key={loan.id} style={styles.loanCard}>
                <View style={styles.loanHeader}>
                  <View style={styles.loanTitleWrap}>
                    <Text style={styles.loanName}>{loan.loanName}</Text>
                    <View style={styles.typeBadge}>
                      <Text style={styles.typeText}>{loan.loanType}</Text>
                    </View>
                  </View>

                  <Text style={styles.outstanding}>{formatINR(loan.currentOutstanding)}</Text>
                </View>

                {/* Progress bar */}
                <View style={styles.progressWrap}>
                  <View style={styles.progressBarTrack}>
                    <View style={[styles.progressBarFill, { width: `${progress}%` }]} />
                  </View>
                  <View style={styles.progressLabels}>
                    <Text style={styles.progressText}>{progress}% Repaid</Text>
                    <Text style={styles.progressText}>EMI: {formatINR(loan.monthlyEMI)}</Text>
                  </View>
                </View>

                {/* Pay Action */}
                <View style={styles.loanActions}>
                  <TouchableOpacity
                    style={styles.payBtn}
                    onPress={() => handleOpenPayModal(loan)}
                    activeOpacity={0.7}
                  >
                    <Check size={13} color="#FFFFFF" />
                    <Text style={styles.payBtnText}>Log Monthly EMI</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Repayment Modal */}
      <Modal visible={payModalVisible} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Log Loan EMI Repayment</Text>
              <TouchableOpacity onPress={() => setPayModalVisible(false)}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.loanTargetName}>{selectedLoan?.loanName}</Text>

            <View style={styles.amountBox}>
              <Text style={styles.currSign}>₹</Text>
              <TextInput
                style={styles.amountInput}
                keyboardType="numeric"
                value={repaymentAmount}
                onChangeText={setRepaymentAmount}
                placeholder="0"
                placeholderTextColor={colors.textMuted}
              />
            </View>

            <TouchableOpacity
              style={styles.submitBtn}
              onPress={handleLogRepayment}
              disabled={isSubmitting}
            >
              <Check size={16} color="#FFFFFF" />
              <Text style={styles.submitBtnText}>
                {isSubmitting ? 'Logging...' : 'Confirm EMI Repayment'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background
  },
  summaryCard: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 10,
    paddingVertical: 14
  },
  summaryCol: {
    alignItems: 'center',
    flex: 1
  },
  summaryLabel: {
    fontSize: 10,
    color: colors.textMuted,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 4
  },
  summaryDebt: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.dangerLight
  },
  summaryEmi: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.warningLight
  },
  summaryDivider: {
    width: 1,
    height: 28,
    backgroundColor: colors.cardBorder
  },
  scrollList: {
    flex: 1,
    paddingHorizontal: 16
  },
  emptyCard: {
    padding: 30,
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    alignItems: 'center',
    gap: 8,
    marginTop: 20
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text
  },
  emptySub: {
    fontSize: 12,
    color: colors.textMuted
  },
  loanCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 14,
    marginBottom: 10,
    gap: 10
  },
  loanHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start'
  },
  loanTitleWrap: {
    gap: 4
  },
  loanName: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.text
  },
  typeBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: 'flex-start'
  },
  typeText: {
    fontSize: 9,
    color: colors.textSecondary,
    fontWeight: '600'
  },
  outstanding: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.dangerLight
  },
  progressWrap: {
    gap: 4
  },
  progressBarTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden'
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: colors.primary
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between'
  },
  progressText: {
    fontSize: 10,
    color: colors.textMuted,
    fontWeight: '600'
  },
  loanActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 2
  },
  payBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6
  },
  payBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF'
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'flex-end'
  },
  modalSheet: {
    backgroundColor: colors.backgroundElevated,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    gap: 12
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text
  },
  loanTargetName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.infoLight
  },
  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingVertical: 12
  },
  currSign: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.primary,
    marginRight: 6
  },
  amountInput: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.text
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    marginTop: 6
  },
  submitBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF'
  }
});
