import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity } from 'react-native';
import { AlertTriangle, Trash2 } from 'lucide-react-native';
import { colors } from '../theme/colors';
import { formatINR } from '../services/currency';
import { haptics } from '../services/haptics';
import { Expense } from '../types';

interface Props {
  visible: boolean;
  expense: Expense | null;
  onClose: () => void;
  onConfirmDelete: () => void;
}

export const DeleteConfirmModal: React.FC<Props> = ({
  visible,
  expense,
  onClose,
  onConfirmDelete
}) => {
  if (!expense) return null;

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.iconWrap}>
            <AlertTriangle size={24} color={colors.danger} />
          </View>

          <Text style={styles.title}>Delete Transaction?</Text>
          <Text style={styles.message}>
            Are you sure you want to delete this expense of{' '}
            <Text style={styles.highlight}>{formatINR(expense.amount)}</Text> (
            {expense.description || expense.categoryName})? This action will permanently remove it from your ledger and revert bank balances.
          </Text>

          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={styles.cancelBtn}
              activeOpacity={0.7}
              onPress={() => {
                haptics.light();
                onClose();
              }}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.deleteBtn}
              activeOpacity={0.8}
              onPress={() => {
                haptics.heavy();
                onConfirmDelete();
              }}
            >
              <Trash2 size={16} color="#FFFFFF" />
              <Text style={styles.deleteText}>Delete Record</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  sheet: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.backgroundElevated,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 20,
    alignItems: 'center'
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.dangerGlow,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 6
  },
  message: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20
  },
  highlight: {
    color: colors.dangerLight,
    fontWeight: '800'
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%'
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.cardBorder
  },
  cancelText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary
  },
  deleteBtn: {
    flex: 1.3,
    flexDirection: 'row',
    gap: 6,
    backgroundColor: colors.danger,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.danger,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 3
  },
  deleteText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF'
  }
});
