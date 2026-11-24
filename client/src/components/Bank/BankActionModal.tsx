import React, { useState, useEffect, useRef } from 'react';
import { BankAccount, BankTransaction, formatINR, formatDateIndian } from '@expense-tracker/shared';
import {
  X,
  Building2,
  ArrowLeftRight,
  ArrowDownLeft,
  Sliders,
  Check,
  Calendar,
  Sparkles,
  Receipt,
  User,
  Tag,
  AlertCircle,
  Clock,
  History,
  Trash2,
  Plus,
  Wallet
} from 'lucide-react';
import { api } from '../../services/api';
import confetti from 'canvas-confetti';
import { haptics } from '../../utils/haptics';
import { DeleteConfirmModal } from '../Common/DeleteConfirmModal';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  bankAccounts?: BankAccount[];
  initialTab?: 'transfer' | 'credit' | 'reconcile' | 'history' | 'add';
  defaultBankId?: number;
  onSuccess: () => void;
}

const INFLOW_CATEGORIES = [
  { name: 'Movie Ticket', icon: '🎬' },
  { name: 'Friend Split', icon: '👥' },
  { name: 'Refund', icon: '🔄' },
  { name: 'Reimbursement', icon: '💼' },
  { name: 'Cashback / Reward', icon: '💰' },
  { name: 'Freelance / Gig', icon: '💻' },
  { name: 'Gift / Family', icon: '🎁' },
  { name: 'Salary Bonus', icon: '⚡' },
  { name: 'Other Inflow', icon: '📥' }
];

export const BankActionModal: React.FC<Props> = ({
  isOpen,
  onClose,
  bankAccounts = [],
  initialTab = 'transfer',
  defaultBankId,
  onSuccess
}) => {
  const [activeTab, setActiveTab] = useState<'transfer' | 'credit' | 'reconcile' | 'history' | 'add'>(
    initialTab || (bankAccounts.length === 0 ? 'add' : 'transfer')
  );

  // New Account Creation State
  const [newBankName, setNewBankName] = useState('');
  const [newAccountType, setNewAccountType] = useState('Savings Account');
  const [newOpeningBalance, setNewOpeningBalance] = useState('');
  const [newAccountNumber, setNewAccountNumber] = useState('');
  const [newIsSalary, setNewIsSalary] = useState(false);

  // Transfer State
  const [transferFromId, setTransferFromId] = useState<number>(() => defaultBankId || bankAccounts[0]?.id || 0);
  const [transferToId, setTransferToId] = useState<number>(() => {
    const other = bankAccounts.find(b => b.id !== (defaultBankId || bankAccounts[0]?.id));
    return other ? other.id : 0;
  });
  const [transferAmount, setTransferAmount] = useState('');
  const [transferNotes, setTransferNotes] = useState('');

  // Credit State
  const [creditBankId, setCreditBankId] = useState<number>(() => defaultBankId || bankAccounts[0]?.id || 0);
  const [creditAmount, setCreditAmount] = useState('');
  const [creditSource, setCreditSource] = useState('');
  const [creditCategory, setCreditCategory] = useState('Movie Ticket');
  const [creditNotes, setCreditNotes] = useState('');

  // Reconcile / Adjustment State
  const [reconcileBankId, setReconcileBankId] = useState<number>(() => defaultBankId || bankAccounts[0]?.id || 0);
  const [reconcileTargetBal, setReconcileTargetBal] = useState('');
  const [reconcileReason, setReconcileReason] = useState('');

  // Shared Date
  const [actionDate, setActionDate] = useState(() => new Date().toISOString().split('T')[0]);

  // History State
  const [historyList, setHistoryList] = useState<BankTransaction[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Status
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resultMessage, setResultMessage] = useState<string | null>(null);

  const wasOpenRef = useRef(false);

  useEffect(() => {
    const isOpening = isOpen && !wasOpenRef.current;
    if (isOpening) {
      if (bankAccounts.length === 0) {
        setActiveTab('add');
      } else if (initialTab) {
        setActiveTab(initialTab);
      } else {
        setActiveTab('transfer');
      }
      if (defaultBankId) {
        setTransferFromId(defaultBankId);
        setCreditBankId(defaultBankId);
        setReconcileBankId(defaultBankId);
      } else if (bankAccounts.length > 0) {
        setTransferFromId(bankAccounts[0].id);
        setCreditBankId(bankAccounts[0].id);
        setReconcileBankId(bankAccounts[0].id);
      }
      setTransferAmount('');
      setCreditAmount('');
      setReconcileTargetBal('');
      setNewBankName('');
      setNewOpeningBalance('');
      setNewAccountNumber('');
      setNewIsSalary(bankAccounts.length === 0);
      setResultMessage(null);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, initialTab, defaultBankId]);

  useEffect(() => {
    if (isOpen && activeTab === 'history') {
      fetchHistory();
    }
  }, [isOpen, activeTab]);

  const fetchHistory = async () => {
    setLoadingHistory(true);
    try {
      const res = await api.getBankTransactions();
      setHistoryList(res);
    } catch (e) {}
    setLoadingHistory(false);
  };

  const [txToDelete, setTxToDelete] = useState<BankTransaction | null>(null);
  const [isDeletingTx, setIsDeletingTx] = useState(false);

  const confirmDeleteTx = async () => {
    if (!txToDelete) return;
    setIsDeletingTx(true);
    haptics.medium();
    try {
      await api.deleteBankTransaction(txToDelete.id);
      haptics.success();
      setTxToDelete(null);
      fetchHistory();
      onSuccess();
    } catch (err: any) {
      alert(err.message || 'Failed to delete transaction');
    } finally {
      setIsDeletingTx(false);
    }
  };

  const handleDeleteTx = (tx: BankTransaction) => {
    setTxToDelete(tx);
    haptics.light();
  };

  if (!isOpen) return null;

  const accounts = bankAccounts;

  // Selected Accounts
  const sourceAccount = accounts.find(a => a.id === transferFromId);
  const destAccount = accounts.find(a => a.id === transferToId);
  const targetCreditAccount = accounts.find(a => a.id === creditBankId);
  const targetReconcileAccount = accounts.find(a => a.id === reconcileBankId);

  // Calculations
  const numTransfer = parseFloat(transferAmount) || 0;
  const numCredit = parseFloat(creditAmount) || 0;
  const numReconcileTarget = parseFloat(reconcileTargetBal);
  const reconcileCurrentBal = targetReconcileAccount ? Number(targetReconcileAccount.currentBalance) : 0;
  const reconcileDiff = !isNaN(numReconcileTarget) ? Math.round((numReconcileTarget - reconcileCurrentBal) * 100) / 100 : 0;

  // 1. Handle Transfer
  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (numTransfer <= 0 || !transferFromId || !transferToId || transferFromId === transferToId) return;

    setIsSubmitting(true);
    try {
      const res = await api.transferBetweenAccounts({
        fromAccountId: transferFromId,
        toAccountId: transferToId,
        amount: numTransfer,
        transferDate: actionDate,
        notes: transferNotes.trim() || undefined
      });

      setResultMessage(res.message);
      onSuccess();
      try { confetti({ particleCount: 45, spread: 70, origin: { y: 0.6 } }); } catch (err) {}
      setTimeout(() => {
        setResultMessage(null);
        onClose();
      }, 1500);
    } catch (err: any) {
      alert(err.message || 'Transfer failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  // 2. Handle Credit
  const handleCreditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (numCredit <= 0 || !creditBankId) return;

    setIsSubmitting(true);
    try {
      const res = await api.creditBankAccount({
        bankAccountId: creditBankId,
        amount: numCredit,
        sourceOrRecipient: creditSource.trim() || 'Direct Inflow',
        category: creditCategory,
        transactionDate: actionDate,
        notes: creditNotes.trim() || undefined
      });

      setResultMessage(res.message);
      onSuccess();
      try { confetti({ particleCount: 45, spread: 70, origin: { y: 0.6 } }); } catch (err) {}
      setTimeout(() => {
        setResultMessage(null);
        onClose();
      }, 1500);
    } catch (err: any) {
      alert(err.message || 'Credit failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  // 3. Handle Reconcile / Variation Adjustment
  const handleReconcileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isNaN(numReconcileTarget) || !reconcileBankId) return;

    setIsSubmitting(true);
    try {
      const res = await api.reconcileBankAccount(reconcileBankId, {
        targetBalance: numReconcileTarget,
        reason: reconcileReason.trim() || undefined,
        reconcileDate: actionDate
      });

      setResultMessage(res.message);
      onSuccess();
      try { confetti({ particleCount: 45, spread: 70, origin: { y: 0.6 } }); } catch (err) {}
      setTimeout(() => {
        setResultMessage(null);
        onClose();
      }, 1500);
    } catch (err: any) {
      alert(err.message || 'Reconciliation failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  // 4. Handle Create New Account Submit
  const handleCreateAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBankName.trim()) {
      alert('Please enter an account / bank name');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.createBankAccount({
        bankName: newBankName.trim(),
        accountType: newAccountType,
        currentBalance: parseFloat(newOpeningBalance) || 0,
        isPrimarySalary: newIsSalary,
        accountNumberMasked: newAccountNumber.trim() ? `•••${newAccountNumber.trim().slice(-4)}` : undefined
      });

      setResultMessage(`Account "${res.bankName}" added successfully!`);
      onSuccess();
      try { confetti({ particleCount: 45, spread: 70, origin: { y: 0.6 } }); } catch (err) {}
      setNewBankName('');
      setNewOpeningBalance('');
      setNewAccountNumber('');
      setTimeout(() => {
        setResultMessage(null);
        onClose();
      }, 1200);
    } catch (err: any) {
      alert(err.message || 'Failed to create account');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="ios-modal-backdrop" onClick={onClose}>
      <div
        className="ios-modal-sheet d-flex flex-column"
        onClick={e => e.stopPropagation()}
        style={{ maxWidth: '580px', maxHeight: 'min(90vh, 760px)', height: 'auto', display: 'flex', flexDirection: 'column' }}
      >
        <div className="ios-grab-handle flex-shrink-0" />

        {/* Header */}
        <div className="d-flex justify-content-between align-items-center mb-2 flex-shrink-0">
          <div className="d-flex align-items-center gap-2">
            <div
              className="d-flex align-items-center justify-content-center text-white fw-bold rounded-4 shadow-sm"
              style={{
                width: '38px',
                height: '38px',
                background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)'
              }}
            >
              <Building2 size={20} />
            </div>
            <div>
              <h6 className="text-white fw-bold mb-0">Bank Account Management</h6>
              <span className="text-dim fs-8">Transfers, Inflow Credits & Statement Reconciliation</span>
            </div>
          </div>
          <button className="btn btn-sm btn-link text-dim p-1" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {/* Success Alert Banner */}
        {resultMessage && (
          <div className="p-2.5 mb-2 rounded-3 bg-success bg-opacity-20 border border-success border-opacity-30 d-flex align-items-center gap-2 text-success fs-8 flex-shrink-0">
            <Check size={16} />
            <span className="fw-bold">{resultMessage}</span>
          </div>
        )}

        {/* 4 Navigation Tabs */}
        <div className="ios-segmented-control mb-2.5 flex-shrink-0" style={{ overflowX: 'auto' }}>
          <button
            type="button"
            className={`ios-segment-btn text-nowrap ${activeTab === 'transfer' ? 'active' : ''}`}
            onClick={() => setActiveTab('transfer')}
          >
            <ArrowLeftRight size={13} className="me-1 flex-shrink-0" /> Transfer
          </button>
          <button
            type="button"
            className={`ios-segment-btn text-nowrap ${activeTab === 'credit' ? 'active' : ''}`}
            onClick={() => setActiveTab('credit')}
          >
            <ArrowDownLeft size={13} className="me-1 flex-shrink-0" /> Inflow
          </button>
          <button
            type="button"
            className={`ios-segment-btn text-nowrap ${activeTab === 'reconcile' ? 'active' : ''}`}
            onClick={() => setActiveTab('reconcile')}
          >
            <Sliders size={13} className="me-1 flex-shrink-0" /> Reconcile
          </button>
          <button
            type="button"
            className={`ios-segment-btn text-nowrap ${activeTab === 'add' ? 'active' : ''}`}
            onClick={() => setActiveTab('add')}
          >
            <Plus size={13} className="me-1 flex-shrink-0 text-emerald" /> Add Account
          </button>
          <button
            type="button"
            className={`ios-segment-btn text-nowrap ${activeTab === 'history' ? 'active' : ''}`}
            onClick={() => setActiveTab('history')}
          >
            <History size={13} className="me-1 flex-shrink-0" /> History
          </button>
        </div>

        {/* Scrollable Tab Body */}
        <div className="overflow-y-auto pe-1 flex-grow-1" style={{ minHeight: 0, paddingBottom: '16px' }}>

        {/* ============================================================== */}
        {/* TAB 1: TRANSFER BETWEEN ACCOUNTS                               */}
        {/* ============================================================== */}
        {activeTab === 'transfer' && (
          accounts.length < 2 ? (
            <div className="glass-card p-4 text-center my-3">
              <ArrowLeftRight size={36} className="text-dim opacity-50 mb-2 mx-auto" />
              <h6 className="fw-bold text-white mb-1">
                {accounts.length === 0 ? 'No Accounts Linked Yet' : 'At Least 2 Accounts Needed'}
              </h6>
              <p className="text-dim fs-8 mb-3">
                {accounts.length === 0
                  ? 'Please link your bank accounts or cash wallet to transfer funds between accounts.'
                  : `You currently have 1 account (${accounts[0].bankName}). Add a second bank account or cash wallet to make transfers.`}
              </p>
              <button
                type="button"
                className="btn btn-success btn-sm px-3 py-2 rounded-3 fw-bold d-inline-flex align-items-center gap-1.5"
                onClick={() => setActiveTab('add')}
              >
                <Plus size={15} /> {accounts.length === 0 ? 'Add First Account' : 'Add Second Account'}
              </button>
            </div>
          ) : (
          <form onSubmit={handleTransferSubmit} className="d-flex flex-column" style={{ minHeight: 0 }}>
            <div className="glass-card p-3 mb-3">
              <label className="text-dim fs-8 fw-bold text-uppercase mb-2 d-block">
                Transfer From (Debit Source)
              </label>
              <div className="d-flex flex-column gap-2 mb-3">
                {accounts.map(acc => {
                  const isSelected = transferFromId === acc.id;
                  return (
                    <div
                      key={acc.id}
                      className="p-2.5 rounded-3 d-flex align-items-center justify-content-between"
                      style={{
                        background: isSelected ? 'rgba(239, 68, 68, 0.14)' : 'var(--ios-surface-subtle, #1E293B)',
                        border: isSelected ? '1.5px solid #ef4444' : '1px solid var(--ios-border-hairline, #1F2937)',
                        cursor: 'pointer'
                      }}
                      onClick={() => setTransferFromId(acc.id)}
                    >
                      <div className="d-flex align-items-center gap-2">
                        <input
                          type="radio"
                          className="form-check-input mt-0"
                          checked={isSelected}
                          onChange={() => setTransferFromId(acc.id)}
                        />
                        <div>
                          <span className="fw-bold fs-7 d-block" style={{ color: 'var(--ios-text-primary, #F8FAFC)' }}>{acc.bankName}</span>
                          <span className="text-dim fs-8">{acc.accountType} ({acc.accountNumberMasked || '••••'})</span>
                        </div>
                      </div>
                      <span className="mono-font fw-bold fs-7" style={{ color: 'var(--ios-text-primary, #F8FAFC)' }}>{formatINR(acc.currentBalance)}</span>
                    </div>
                  );
                })}
              </div>

              <label className="text-dim fs-8 fw-bold text-uppercase mb-2 d-block">
                Transfer To (Credit Destination)
              </label>
              <div className="d-flex flex-column gap-2">
                {accounts.map(acc => {
                  const isSelected = transferToId === acc.id;
                  const isSame = transferFromId === acc.id;
                  return (
                    <div
                      key={acc.id}
                      className="p-2.5 rounded-3 d-flex align-items-center justify-content-between"
                      style={{
                        background: isSelected ? 'rgba(48, 209, 88, 0.14)' : 'var(--ios-surface-subtle, #1E293B)',
                        border: isSelected ? '1.5px solid var(--ios-green)' : '1px solid var(--ios-border-hairline, #1F2937)',
                        cursor: isSame ? 'not-allowed' : 'pointer',
                        opacity: isSame ? 0.4 : 1
                      }}
                      onClick={() => { if (!isSame) setTransferToId(acc.id); }}
                    >
                      <div className="d-flex align-items-center gap-2">
                        <input
                          type="radio"
                          className="form-check-input mt-0"
                          checked={isSelected}
                          disabled={isSame}
                          onChange={() => { if (!isSame) setTransferToId(acc.id); }}
                        />
                        <div>
                          <span className="fw-bold fs-7 d-block" style={{ color: 'var(--ios-text-primary, #F8FAFC)' }}>{acc.bankName}</span>
                          <span className="text-dim fs-8">{acc.accountType} ({acc.accountNumberMasked || '••••'})</span>
                        </div>
                      </div>
                      <span className="mono-font fw-bold text-emerald fs-7">{formatINR(acc.currentBalance)}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Transfer Amount */}
            <div className="glass-card p-3 mb-3 text-center">
              <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Transfer Amount (₹)</label>
              <div className="d-flex align-items-center justify-content-center py-2">
                <span className="mono-font fw-bold text-emerald" style={{ fontSize: '2.5rem', marginRight: '6px' }}>₹</span>
                <input
                  type="text"
                  inputMode="decimal"
                  pattern="[0-9]*\.?[0-9]*"
                  className="mono-font fw-bold bg-transparent border-0 p-0 text-start"
                  style={{
                    fontSize: '2.8rem',
                    outline: 'none',
                    width: transferAmount ? `${Math.max(2, transferAmount.length + 0.3)}ch` : '3ch',
                    maxWidth: '240px',
                    caretColor: '#30d158',
                    color: 'var(--ios-text-primary, #F8FAFC)'
                  }}
                  placeholder="0"
                  value={transferAmount}
                  onChange={e => {
                    const val = e.target.value;
                    if (val === '' || /^\d*\.?\d*$/.test(val)) setTransferAmount(val);
                  }}
                  required
                />
              </div>

              {/* Live Balance Impact Preview */}
              {numTransfer > 0 && sourceAccount && destAccount && (
                <div className="p-2.5 rounded-3 bg-dark bg-opacity-60 border border-white border-opacity-10 text-start fs-8 mt-2">
                  <div className="d-flex justify-content-between mb-1">
                    <span className="text-dim">{sourceAccount.bankName} After:</span>
                    <span className="mono-font text-danger fw-bold">
                      {formatINR(Math.round((Number(sourceAccount.currentBalance) - numTransfer) * 100) / 100)}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between">
                    <span className="text-dim">{destAccount.bankName} After:</span>
                    <span className="mono-font text-emerald fw-bold">
                      {formatINR(Math.round((Number(destAccount.currentBalance) + numTransfer) * 100) / 100)}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Transfer Memo */}
            <div className="mb-3">
              <div className="ios-input-group">
                <input
                  type="text"
                  className="ios-input"
                  placeholder="Transfer note / reference (e.g. UPI transfer, funds shift)"
                  value={transferNotes}
                  onChange={e => setTransferNotes(e.target.value)}
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary w-100 py-3 fw-bold rounded-4 mb-2 d-flex align-items-center justify-content-center gap-2"
              style={{
                background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                border: 'none',
                boxShadow: '0 8px 24px rgba(14, 165, 233, 0.4)'
              }}
              disabled={isSubmitting || numTransfer <= 0 || transferFromId === transferToId}
            >
              <ArrowLeftRight size={18} />
              {isSubmitting ? 'Processing Transfer...' : `Transfer ${numTransfer > 0 ? formatINR(numTransfer) : ''}`}
            </button>
          </form>
          )
        )}

        {/* ============================================================== */}
        {/* TAB 2: CREDIT / INFLOW TO ACCOUNT                              */}
        {/* ============================================================== */}
        {activeTab === 'credit' && (
          accounts.length === 0 ? (
            <div className="glass-card p-4 text-center my-3">
              <Wallet size={36} className="text-dim opacity-50 mb-2 mx-auto" />
              <h6 className="fw-bold text-white mb-1">No Accounts Available</h6>
              <p className="text-dim fs-8 mb-3">
                Please add a bank account or cash wallet first before recording income or credits.
              </p>
              <button
                type="button"
                className="btn btn-success btn-sm px-3 py-2 rounded-3 fw-bold d-inline-flex align-items-center gap-1.5"
                onClick={() => setActiveTab('add')}
              >
                <Plus size={15} /> Add Bank Account
              </button>
            </div>
          ) : (
          <form onSubmit={handleCreditSubmit} className="d-flex flex-column" style={{ minHeight: 0 }}>
            <div className="glass-card p-3 mb-3 text-center">
              <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Credit Amount (₹)</label>
              <div className="d-flex align-items-center justify-content-center py-2">
                <span className="mono-font fw-bold text-emerald" style={{ fontSize: '2.5rem', marginRight: '6px' }}>₹</span>
                <input
                  type="text"
                  inputMode="decimal"
                  pattern="[0-9]*\.?[0-9]*"
                  className="mono-font fw-bold text-white bg-transparent border-0 p-0 text-start"
                  style={{
                    fontSize: '2.8rem',
                    outline: 'none',
                    width: creditAmount ? `${Math.max(2, creditAmount.length + 0.3)}ch` : '3ch',
                    maxWidth: '240px',
                    caretColor: '#30d158'
                  }}
                  placeholder="0"
                  value={creditAmount}
                  onChange={e => {
                    const val = e.target.value;
                    if (val === '' || /^\d*\.?\d*$/.test(val)) setCreditAmount(val);
                  }}
                  required
                />
              </div>

              {/* Quick Presets */}
              <div className="d-flex justify-content-center gap-1.5 flex-wrap mt-1">
                <button type="button" className="ios-chip" onClick={() => setCreditAmount('387')}>
                  🎬 ₹387 (Anbu)
                </button>
                <button type="button" className="ios-chip" onClick={() => setCreditAmount('500')}>+₹500</button>
                <button type="button" className="ios-chip" onClick={() => setCreditAmount('1000')}>+₹1,000</button>
                <button type="button" className="ios-chip" onClick={() => setCreditAmount('2000')}>+₹2,000</button>
              </div>
            </div>

            {/* Account Selector */}
            <div className="glass-card p-3 mb-3">
              <label className="text-dim fs-8 fw-bold text-uppercase mb-2 d-block">Deposit Into Account</label>
              <div className="d-flex flex-column gap-2">
                {accounts.map(acc => {
                  const isSelected = creditBankId === acc.id;
                  return (
                    <div
                      key={acc.id}
                      className="p-2.5 rounded-3 d-flex align-items-center justify-content-between"
                      style={{
                        background: isSelected ? 'rgba(48, 209, 88, 0.16)' : 'rgba(255, 255, 255, 0.04)',
                        border: isSelected ? '1.5px solid var(--ios-green)' : '1px solid rgba(255, 255, 255, 0.08)',
                        cursor: 'pointer'
                      }}
                      onClick={() => setCreditBankId(acc.id)}
                    >
                      <div className="d-flex align-items-center gap-2">
                        <input
                          type="radio"
                          className="form-check-input mt-0"
                          checked={isSelected}
                          onChange={() => setCreditBankId(acc.id)}
                        />
                        <div>
                          <span className="text-white fw-bold fs-7 d-block">{acc.bankName}</span>
                          <span className="text-dim fs-8">{acc.accountType}</span>
                        </div>
                      </div>
                      <div className="text-end">
                        <span className="mono-font fw-bold text-white fs-7 d-block">{formatINR(acc.currentBalance)}</span>
                        {isSelected && numCredit > 0 && (
                          <span className="mono-font text-emerald fs-8">➔ {formatINR(Number(acc.currentBalance) + numCredit)}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Received From & Category */}
            <div className="glass-card p-3 mb-3">
              <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Received From (Source)</label>
              <div className="ios-input-group mb-2">
                <input
                  type="text"
                  className="ios-input fs-7"
                  placeholder="e.g. Anbu, Amazon, Google Pay"
                  value={creditSource}
                  onChange={e => setCreditSource(e.target.value)}
                  required
                />
              </div>

              <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Inflow Category</label>
              <div className="d-flex gap-1.5 flex-wrap">
                {INFLOW_CATEGORIES.map(cat => (
                  <button
                    key={cat.name}
                    type="button"
                    className={`ios-chip py-1 px-2 ${creditCategory === cat.name ? 'active' : ''}`}
                    onClick={() => setCreditCategory(cat.name)}
                  >
                    <span className="me-1">{cat.icon}</span> {cat.name}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-success w-100 py-3 fw-bold rounded-4 mb-2 d-flex align-items-center justify-content-center gap-2"
              style={{
                background: 'linear-gradient(135deg, #30d158 0%, #249d42 100%)',
                border: 'none',
                boxShadow: '0 8px 24px rgba(48, 209, 88, 0.4)'
              }}
              disabled={isSubmitting || numCredit <= 0}
            >
              <Check size={18} />
              {isSubmitting ? 'Crediting Account...' : `Credit ${numCredit > 0 ? formatINR(numCredit) : ''} to ${targetCreditAccount?.bankName}`}
            </button>
          </form>
          )
        )}

        {/* ============================================================== */}
        {/* TAB 3: RECONCILE / BALANCE ADJUSTMENT                          */}
        {/* ============================================================== */}
        {activeTab === 'reconcile' && (
          accounts.length === 0 ? (
            <div className="glass-card p-4 text-center my-3">
              <Sliders size={36} className="text-dim opacity-50 mb-2 mx-auto" />
              <h6 className="fw-bold text-white mb-1">No Accounts to Reconcile</h6>
              <p className="text-dim fs-8 mb-3">
                Please add a bank account or cash wallet first to verify and reconcile statement balances.
              </p>
              <button
                type="button"
                className="btn btn-success btn-sm px-3 py-2 rounded-3 fw-bold d-inline-flex align-items-center gap-1.5"
                onClick={() => setActiveTab('add')}
              >
                <Plus size={15} /> Add Bank Account
              </button>
            </div>
          ) : (
          <form onSubmit={handleReconcileSubmit} className="d-flex flex-column" style={{ minHeight: 0 }}>
            <div className="glass-card p-3 mb-3">
              <div className="d-flex align-items-center gap-2 mb-2">
                <Sliders size={16} className="text-warning" />
                <span className="text-white fw-bold fs-7">Bank Statement Reconciliation</span>
              </div>
              <span className="text-dim fs-8 d-block mb-3">
                Verify your real bank app or SMS balance. If there is any difference, enter your verified balance.
                The variation is automatically logged as an adjustment transaction.
              </span>

              <label className="text-dim fs-8 fw-bold text-uppercase mb-2 d-block">Select Account to Reconcile</label>
              <div className="d-flex flex-column gap-2 mb-3">
                {accounts.map(acc => {
                  const isSelected = reconcileBankId === acc.id;
                  return (
                    <div
                      key={acc.id}
                      className="p-2.5 rounded-3 d-flex align-items-center justify-content-between"
                      style={{
                        background: isSelected ? 'rgba(234, 179, 8, 0.16)' : 'rgba(255, 255, 255, 0.04)',
                        border: isSelected ? '1.5px solid #eab308' : '1px solid rgba(255, 255, 255, 0.08)',
                        cursor: 'pointer'
                      }}
                      onClick={() => {
                        setReconcileBankId(acc.id);
                        setReconcileTargetBal(acc.currentBalance.toString());
                      }}
                    >
                      <div>
                        <span className="text-white fw-bold fs-7 d-block">{acc.bankName}</span>
                        <span className="text-dim fs-8">{acc.accountType} ({acc.accountNumberMasked || '••••'})</span>
                      </div>
                      <span className="mono-font fw-bold text-white fs-7">{formatINR(acc.currentBalance)}</span>
                    </div>
                  );
                })}
              </div>

              {/* Target Verified Balance */}
              <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                Verified Balance From Bank (₹)
              </label>
              <div className="ios-input-group d-flex align-items-center gap-2 mb-2">
                <span className="mono-font fw-bold text-warning">₹</span>
                <input
                  type="text"
                  inputMode="decimal"
                  pattern="[0-9]*\.?[0-9]*"
                  className="ios-input mono-font fs-5 fw-bold"
                  placeholder={reconcileCurrentBal.toString()}
                  value={reconcileTargetBal}
                  onChange={e => {
                    const val = e.target.value;
                    if (val === '' || /^\d*\.?\d*$/.test(val)) setReconcileTargetBal(val);
                  }}
                  required
                />
              </div>

              {/* Live Variation Indicator */}
              {!isNaN(numReconcileTarget) && (
                <div
                  className={`p-3 rounded-4 border ${
                    reconcileDiff > 0
                      ? 'bg-success bg-opacity-10 border-success border-opacity-30'
                      : reconcileDiff < 0
                      ? 'bg-danger bg-opacity-10 border-danger border-opacity-30'
                      : 'bg-dark bg-opacity-40 border-white border-opacity-10'
                  }`}
                >
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <span className="text-dim fs-8">Current Tracker Balance:</span>
                    <span className="mono-font text-white fw-bold fs-8">{formatINR(reconcileCurrentBal)}</span>
                  </div>
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <span className="text-dim fs-8">New Verified Balance:</span>
                    <span className="mono-font text-white fw-bold fs-8">{formatINR(numReconcileTarget)}</span>
                  </div>
                  <div className="d-flex justify-content-between align-items-center pt-2 border-top border-white border-opacity-10">
                    <span className="text-dim fs-8 fw-bold">Variation to Record:</span>
                    <span
                      className={`mono-font fw-bold fs-7 ${
                        reconcileDiff > 0 ? 'text-success' : reconcileDiff < 0 ? 'text-danger' : 'text-dim'
                      }`}
                    >
                      {reconcileDiff > 0 ? `+${formatINR(reconcileDiff)} (Incoming Credit)` : reconcileDiff < 0 ? `-${formatINR(Math.abs(reconcileDiff))} (Adjustment Debit)` : '₹0.00 (Balanced)'}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Optional Reason */}
            <div className="mb-3">
              <div className="ios-input-group">
                <input
                  type="text"
                  className="ios-input"
                  placeholder="Reason / note (e.g. Bank SMS sync, interest, difference adjustment)"
                  value={reconcileReason}
                  onChange={e => setReconcileReason(e.target.value)}
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-warning w-100 py-3 fw-bold rounded-4 mb-2 d-flex align-items-center justify-content-center gap-2 text-dark"
              style={{
                background: 'linear-gradient(135deg, #eab308 0%, #ca8a04 100%)',
                border: 'none',
                boxShadow: '0 8px 24px rgba(234, 179, 8, 0.4)'
              }}
              disabled={isSubmitting || isNaN(numReconcileTarget)}
            >
              <Check size={18} />
              {isSubmitting ? 'Reconciling Ledger...' : 'Reconcile Balance & Sync Ledger'}
            </button>
          </form>
          )
        )}

        {/* ============================================================== */}
        {/* TAB 4: ADD & MANAGE BANK ACCOUNTS / CASH WALLETS              */}
        {/* ============================================================== */}
        {activeTab === 'add' && (
          <form onSubmit={handleCreateAccountSubmit} className="d-flex flex-column" style={{ minHeight: 0 }}>
            <div className="glass-card p-3 mb-3">
              <div className="d-flex align-items-center gap-2 mb-2">
                <Building2 size={16} className="text-emerald" />
                <span className="text-white fw-bold fs-7">Add Bank / Liquid Account</span>
              </div>
              <span className="text-dim fs-8 d-block mb-3">
                Link your bank account, savings, or cash wallet to track liquid balances and enable one-tap payment deductions.
              </span>

              {/* Account / Bank Name */}
              <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                Bank / Account Name *
              </label>
              <div className="ios-input-group mb-2">
                <input
                  type="text"
                  className="ios-input text-white fw-semibold"
                  placeholder="e.g. HDFC Bank, SBI, Cash Wallet, Paytm"
                  value={newBankName}
                  onChange={e => setNewBankName(e.target.value)}
                  required
                />
              </div>

              {/* Quick Preset Pills */}
              <div className="d-flex gap-1.5 flex-wrap mb-3">
                {['HDFC Bank', 'State Bank of India', 'ICICI Bank', 'Axis Bank', 'Cash in Hand', 'Paytm / UPI'].map(preset => (
                  <button
                    key={preset}
                    type="button"
                    className="btn btn-sm btn-outline-secondary py-0.5 px-2 rounded-3 text-dim fs-8"
                    onClick={() => {
                      setNewBankName(preset);
                      if (preset.includes('Cash')) setNewAccountType('Cash Wallet');
                      else if (preset.includes('UPI') || preset.includes('Paytm')) setNewAccountType('Digital Wallet / UPI');
                      else setNewAccountType('Savings Account');
                    }}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              {/* Account Type */}
              <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                Account Type
              </label>
              <div className="mb-3">
                <select
                  className="form-select form-control-custom"
                  value={newAccountType}
                  onChange={e => setNewAccountType(e.target.value)}
                >
                  <option value="Savings Account">Savings Account</option>
                  <option value="Salary Account">Salary Account</option>
                  <option value="Current Account">Current Account</option>
                  <option value="Cash Wallet">Cash Wallet (Cash in Hand)</option>
                  <option value="Digital Wallet / UPI">Digital Wallet / UPI (Paytm, GPay, PhonePe)</option>
                  <option value="Other">Other / Investment</option>
                </select>
              </div>

              {/* Current / Opening Balance */}
              <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                Current Opening Balance (₹) *
              </label>
              <div className="ios-input-group d-flex align-items-center gap-2 mb-3">
                <span className="mono-font fw-bold text-emerald fs-5">₹</span>
                <input
                  type="text"
                  inputMode="decimal"
                  pattern="[0-9]*\.?[0-9]*"
                  className="ios-input mono-font fs-4 fw-bold text-emerald"
                  placeholder="0.00"
                  value={newOpeningBalance}
                  onChange={e => {
                    const val = e.target.value;
                    if (val === '' || /^\d*\.?\d*$/.test(val)) setNewOpeningBalance(val);
                  }}
                  required
                />
              </div>

              {/* Account Number (Optional) */}
              <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                Account Number / Identifier (Optional, Last 4 digits)
              </label>
              <div className="ios-input-group mb-3">
                <input
                  type="text"
                  maxLength={16}
                  className="ios-input mono-font"
                  placeholder="e.g. 5824 or UPI handle"
                  value={newAccountNumber}
                  onChange={e => setNewAccountNumber(e.target.value)}
                />
              </div>

              {/* Primary Salary Account Toggle */}
              <div
                className="p-2.5 rounded-3 d-flex align-items-center justify-content-between cursor-pointer"
                style={{ background: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255, 255, 255, 0.08)' }}
                onClick={() => setNewIsSalary(!newIsSalary)}
              >
                <div>
                  <span className="text-white fw-bold fs-7 d-block">Primary Salary Account</span>
                  <span className="text-dim fs-8">Mark as your main salary receiving account</span>
                </div>
                <input
                  type="checkbox"
                  className="form-check-input mt-0 fs-5 cursor-pointer"
                  checked={newIsSalary}
                  onChange={e => setNewIsSalary(e.target.checked)}
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-success w-100 py-3 fw-bold rounded-4 mb-3 d-flex align-items-center justify-content-center gap-2 text-white"
              style={{
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                border: 'none',
                boxShadow: '0 8px 24px rgba(16, 185, 129, 0.4)'
              }}
              disabled={isSubmitting || !newBankName.trim()}
            >
              <Plus size={18} />
              {isSubmitting ? 'Saving Account...' : 'Save & Link Account'}
            </button>

            {/* Existing Linked Accounts List with Delete Option */}
            {accounts.length > 0 && (
              <div className="mt-3">
                <div className="text-dim fs-8 fw-bold text-uppercase mb-2">Existing Linked Accounts ({accounts.length})</div>
                <div className="d-flex flex-column gap-2">
                  {accounts.map(acc => (
                    <div
                      key={acc.id}
                      className="p-2.5 rounded-3 d-flex align-items-center justify-content-between"
                      style={{ background: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.07)' }}
                    >
                      <div className="d-flex align-items-center gap-2">
                        <div
                          className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold"
                          style={{
                            width: '32px',
                            height: '32px',
                            background: acc.isPrimarySalary ? '#0284c7' : '#30d158',
                            fontSize: '11px'
                          }}
                        >
                          {acc.bankName.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div className="d-flex align-items-center gap-1.5">
                            <span className="text-white fw-bold fs-7">{acc.bankName}</span>
                            {acc.isPrimarySalary && (
                              <span className="badge-soft badge-soft-success py-0 px-1" style={{ fontSize: '8px' }}>
                                Salary
                              </span>
                            )}
                          </div>
                          <span className="text-dim fs-8">{acc.accountType} ({acc.accountNumberMasked || '••••'})</span>
                        </div>
                      </div>

                      <div className="d-flex align-items-center gap-2">
                        <span className="mono-font fw-bold text-white fs-7">{formatINR(acc.currentBalance)}</span>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger p-1 rounded-3"
                          style={{ border: '1px solid rgba(239,68,68,0.3)', background: 'rgba(239,68,68,0.08)' }}
                          title="Delete Account"
                          onClick={async () => {
                            if (window.confirm(`Delete bank account "${acc.bankName}"? Transactions associated with this account may lose account linkage.`)) {
                              try {
                                await api.deleteBankAccount(acc.id);
                                onSuccess();
                              } catch (err: any) {
                                alert(err.message || 'Failed to delete account');
                              }
                            }
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </form>
        )}

        {/* ============================================================== */}
        {/* TAB 5: BANK TRANSACTION HISTORY                                */}
        {/* ============================================================== */}
        {activeTab === 'history' && (
          <div>
            <div className="d-flex justify-content-between align-items-center mb-2 px-1">
              <span className="text-dim fs-8 fw-bold text-uppercase">Recent Bank Inflows & Movements</span>
              <button className="btn btn-sm btn-link text-dim p-0 fs-8" onClick={fetchHistory}>
                Refresh
              </button>
            </div>

            {loadingHistory ? (
              <div className="p-4 text-center text-dim fs-8">Loading transaction records...</div>
            ) : historyList.length === 0 ? (
              <div className="p-4 text-center text-dim fs-8 glass-card">No bank transactions recorded yet.</div>
            ) : (
              <div className="d-flex flex-column gap-2 overflow-y-auto" style={{ maxHeight: '55vh' }}>
                {historyList.map(tx => {
                  const isCredit = tx.transactionType === 'CREDIT';
                  return (
                    <div key={tx.id} className="glass-card p-3 d-flex align-items-center justify-content-between">
                      <div className="d-flex align-items-center gap-2.5">
                        <div
                          className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold shadow-sm"
                          style={{
                            width: '34px',
                            height: '34px',
                            background: isCredit
                              ? 'linear-gradient(135deg, #30d158 0%, #16a34a 100%)'
                              : 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
                            fontSize: '11px'
                          }}
                        >
                          {isCredit ? '+' : '-'}
                        </div>
                        <div>
                          <div className="d-flex align-items-center gap-1.5">
                            <span className="text-white fw-bold fs-7">{tx.sourceOrRecipient}</span>
                            <span className="badge-soft badge-soft-info py-0 px-1.5" style={{ fontSize: '9px' }}>
                              {tx.category}
                            </span>
                          </div>
                          <span className="text-dim fs-8">
                            {formatDateIndian(tx.transactionDate)} {tx.notes ? `• ${tx.notes}` : ''}
                          </span>
                        </div>
                      </div>

                      <div className="d-flex align-items-center gap-3">
                        <div className="text-end">
                          <span
                            className={`mono-font fw-bold fs-6 d-block ${
                              isCredit ? 'text-success' : 'text-danger'
                            }`}
                          >
                            {isCredit ? '+' : '-'}{formatINR(tx.amount)}
                          </span>
                          {tx.balanceAfter !== undefined && (
                            <span className="mono-font text-dim fs-8">Bal: {formatINR(tx.balanceAfter)}</span>
                          )}
                        </div>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger p-1 rounded-3"
                          style={{ border: '1px solid rgba(239,68,68,0.3)', background: 'rgba(239,68,68,0.08)' }}
                          title="Delete / Reverse transaction"
                          onClick={() => handleDeleteTx(tx)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
        </div>
      </div>

      {txToDelete && (
        <DeleteConfirmModal
          isOpen={Boolean(txToDelete)}
          onClose={() => setTxToDelete(null)}
          onConfirm={confirmDeleteTx}
          title="Delete Bank Transaction"
          description={`Delete this transaction permanently? This will ${txToDelete.transactionType === 'CREDIT' ? 'deduct' : 'refund'} ${formatINR(txToDelete.amount)} ${txToDelete.transactionType === 'CREDIT' ? 'back from' : 'back to'} your bank account balance.`}
          details={[
            { label: 'Payee / Source', value: txToDelete.sourceOrRecipient },
            { label: 'Amount', value: formatINR(txToDelete.amount), isAmount: true },
            { label: 'Type', value: txToDelete.transactionType === 'CREDIT' ? '🟢 Inflow (Credit)' : '🔴 Outflow (Debit)' },
            { label: 'Category', value: txToDelete.category || 'General' },
            { label: 'Date', value: formatDateIndian(txToDelete.transactionDate) }
          ]}
          isDeleting={isDeletingTx}
        />
      )}
    </div>
  );
};
