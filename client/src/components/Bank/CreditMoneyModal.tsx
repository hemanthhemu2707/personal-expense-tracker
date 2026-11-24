import React, { useState, useEffect, useRef } from 'react';
import { BankAccount, formatINR, formatDateIndian } from '@expense-tracker/shared';
import { X, Building2, Calendar, Sparkles, Check, ArrowDownLeft, Receipt, Tag, User } from 'lucide-react';
import { api } from '../../services/api';
import confetti from 'canvas-confetti';
import { playPhonePeChime } from '../../services/phonepeAudio';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  bankAccounts?: BankAccount[];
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

export const CreditMoneyModal: React.FC<Props> = ({
  isOpen,
  onClose,
  bankAccounts,
  defaultBankId,
  onSuccess
}) => {
  const [amount, setAmount] = useState('');
  const [selectedBankId, setSelectedBankId] = useState<number>(() => defaultBankId || 2);
  const [sourceOrRecipient, setSourceOrRecipient] = useState('');
  const [category, setCategory] = useState('Movie Ticket');
  const [transactionDate, setTransactionDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successData, setSuccessData] = useState<any | null>(null);

  const amountInputRef = useRef<HTMLInputElement>(null);

  // Strictly dynamic accounts from database
  const accounts = bankAccounts || [];

  const wasOpenRef = useRef(false);

  useEffect(() => {
    const isOpening = isOpen && !wasOpenRef.current;
    if (isOpening) {
      if (defaultBankId) setSelectedBankId(defaultBankId);
      setTimeout(() => amountInputRef.current?.focus(), 120);
      setSuccessData(null);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, defaultBankId]);

  if (!isOpen) return null;

  const selectedAccount = accounts.find(a => a.id === selectedBankId) || accounts[0];
  const numAmount = parseFloat(amount) || 0;
  const projectedBalance = selectedAccount ? Math.round((Number(selectedAccount.currentBalance) + numAmount) * 100) / 100 : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (numAmount <= 0) return;

    setIsSubmitting(true);
    try {
      const res = await api.creditBankAccount({
        bankAccountId: selectedBankId,
        amount: numAmount,
        sourceOrRecipient: sourceOrRecipient.trim() || 'Direct Inflow',
        category,
        transactionDate,
        notes: notes.trim() || undefined
      });

      setSuccessData(res);
      onSuccess();
      playPhonePeChime();

      try {
        confetti({
          particleCount: 50,
          spread: 80,
          origin: { y: 0.6 }
        });
      } catch (err) {}
    } catch (err: any) {
      alert(err.message || 'Failed to credit bank account');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDone = () => {
    setSuccessData(null);
    setAmount('');
    setSourceOrRecipient('');
    setNotes('');
    onClose();
  };

  const setDateToday = () => setTransactionDate(new Date().toISOString().split('T')[0]);
  const setDateYesterday = () => {
    const yesterday = new Date(Date.now() - 86400000);
    setTransactionDate(yesterday.toISOString().split('T')[0]);
  };

  const isToday = transactionDate === new Date().toISOString().split('T')[0];
  const isYesterday = transactionDate === new Date(Date.now() - 86400000).toISOString().split('T')[0];

  return (
    <div className="ios-modal-backdrop" onClick={onClose}>
      <div
        className="ios-modal-sheet d-flex flex-column"
        onClick={e => e.stopPropagation()}
        style={{
          maxWidth: '520px',
          maxHeight: 'min(90vh, 740px)',
          height: 'auto',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        <div className="ios-grab-handle flex-shrink-0" />

        {/* Header (44px min touch target compliant) */}
        <div className="d-flex justify-content-between align-items-center mb-3 flex-shrink-0">
          <div className="d-flex align-items-center gap-3">
            <div
              className="d-flex align-items-center justify-content-center text-white fw-bold shadow-sm flex-shrink-0"
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)'
              }}
            >
              <ArrowDownLeft size={20} />
            </div>
            <div>
              <h6 className="text-white fw-bold mb-0" style={{ fontSize: '18px', lineHeight: '24px' }}>
                Credit Money / Inflow
              </h6>
              <span className="text-dim" style={{ fontSize: '14px', lineHeight: '20px' }}>
                Deposit money from friends, splits, refunds &amp; sources
              </span>
            </div>
          </div>
          <button
            type="button"
            className="d-flex align-items-center justify-content-center rounded-full border-0 cursor-pointer text-dim"
            style={{ width: '44px', height: '44px', backgroundColor: 'var(--ios-surface-subtle, #1E293B)' }}
            onClick={handleDone}
          >
            <X size={20} />
          </button>
        </div>

        {successData ? (
          /* SUCCESS CONFIRMATION RECEIPT */
          <div className="text-center py-2">
            <div className="glass-card p-4 mb-3 border-emerald border-opacity-50">
              <div className="d-inline-flex p-3 rounded-circle bg-emerald bg-opacity-20 text-emerald mb-2">
                <Check size={36} />
              </div>
              <h5 className="text-white fw-bold mb-1">Money Credited Successfully!</h5>
              <span className="text-dim fs-8 d-block mb-3">
                {sourceOrRecipient ? `Received from ${sourceOrRecipient}` : 'Direct deposit'}
              </span>

              <div className="mono-font fw-bold text-emerald mb-3" style={{ fontSize: '2.4rem' }}>
                +{formatINR(successData.amountCredited)}
              </div>

              <div
                className="p-3 rounded-4 text-start fs-8"
                style={{
                  backgroundColor: 'var(--ios-surface-subtle, #1E293B)',
                  border: '1px solid var(--ios-border-hairline, #1F2937)'
                }}
              >
                <div className="d-flex justify-content-between mb-1">
                  <span className="text-dim">Credited Account:</span>
                  <span className="fw-bold" style={{ color: 'var(--ios-text-primary, #F8FAFC)' }}>{successData.bankName}</span>
                </div>
                <div className="d-flex justify-content-between mb-1">
                  <span className="text-dim">Category:</span>
                  <span className="text-light">{category}</span>
                </div>
                <div className="d-flex justify-content-between mb-1">
                  <span className="text-dim">Date:</span>
                  <span className="mono-font text-light">{formatDateIndian(transactionDate)}</span>
                </div>
                <div className="d-flex justify-content-between pt-2 mt-2 border-top border-white border-opacity-10">
                  <span className="text-dim">New Account Balance:</span>
                  <span className="mono-font fw-bold text-emerald fs-7">{formatINR(successData.newBalance)}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-success w-100 py-3 fw-bold rounded-4"
              onClick={handleDone}
            >
              Done & Update Dashboard
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="d-flex flex-column flex-grow-1 overflow-hidden" style={{ minHeight: 0 }}>
            <div className="overflow-y-auto pe-1 flex-grow-1 d-flex flex-column gap-2" style={{ minHeight: 0, paddingBottom: '16px' }}>
              {/* 1. Large Centered Amount Input */}
            <div className="glass-card p-3 mb-3 text-center">
              <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                Credit Amount (₹)
              </label>

              <div className="d-flex align-items-center justify-content-center py-2">
                <span
                  className="mono-font fw-bold text-emerald"
                  style={{ fontSize: '2.5rem', marginRight: '6px', lineHeight: 1 }}
                >
                  ₹
                </span>
                <input
                  ref={amountInputRef}
                  type="text"
                  inputMode="decimal"
                  pattern="[0-9]*\.?[0-9]*"
                  autoComplete="off"
                  className="mono-font fw-bold bg-transparent border-0 p-0 text-start"
                  style={{
                    fontSize: '2.8rem',
                    outline: 'none',
                    letterSpacing: '-0.02em',
                    width: amount ? `${Math.max(2, amount.length + 0.3)}ch` : '3ch',
                    maxWidth: '240px',
                    lineHeight: 1,
                    caretColor: '#30d158',
                    color: 'var(--ios-text-primary, #F8FAFC)'
                  }}
                  placeholder="0"
                  value={amount}
                  onChange={e => {
                    const val = e.target.value;
                    if (val === '' || /^\d*\.?\d*$/.test(val)) setAmount(val);
                  }}
                  required
                />
              </div>

              {/* Quick Preset Buttons */}
              <div className="d-flex justify-content-center gap-1.5 flex-wrap mt-1">
                <button type="button" className="ios-chip" onClick={() => setAmount('387')}>
                  🎬 ₹387 (Movie)
                </button>
                <button type="button" className="ios-chip" onClick={() => setAmount('500')}>
                  +₹500
                </button>
                <button type="button" className="ios-chip" onClick={() => setAmount('1000')}>
                  +₹1,000
                </button>
                <button type="button" className="ios-chip" onClick={() => setAmount('2000')}>
                  +₹2,000
                </button>
              </div>
            </div>

            {/* 2. Destination Bank Account Selector */}
            <div className="glass-card p-3 mb-3">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <label className="text-dim fs-8 fw-bold text-uppercase d-flex align-items-center gap-1 mb-0">
                  <Building2 size={14} className="text-primary" />
                  <span>Deposit Into Account</span>
                </label>
                <span className="badge-soft badge-soft-primary fs-8">
                  {selectedAccount?.bankName}
                </span>
              </div>

              <div className="d-flex flex-column gap-2">
                {accounts.map(acc => {
                  const isSelected = selectedBankId === acc.id;
                  return (
                    <div
                      key={acc.id}
                      className="p-2.5 rounded-3 d-flex align-items-center justify-content-between"
                      style={{
                        background: isSelected ? 'rgba(14, 165, 233, 0.16)' : 'rgba(255, 255, 255, 0.04)',
                        border: isSelected ? '1.5px solid #0ea5e9' : '1px solid rgba(255, 255, 255, 0.08)',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                      onClick={() => setSelectedBankId(acc.id)}
                    >
                      <div className="d-flex align-items-center gap-2.5">
                        <input
                          type="radio"
                          className="form-check-input mt-0"
                          checked={isSelected}
                          onChange={() => setSelectedBankId(acc.id)}
                        />
                        <div>
                          <div className="d-flex align-items-center gap-1.5">
                            <span className="text-white fw-bold fs-7">{acc.bankName}</span>
                            {acc.isPrimarySalary && (
                              <span className="badge-soft badge-soft-success py-0 px-1.5" style={{ fontSize: '9px' }}>
                                Salary A/c
                              </span>
                            )}
                          </div>
                          <span className="text-dim fs-8">{acc.accountType} ({acc.accountNumberMasked || '••••'})</span>
                        </div>
                      </div>

                      <div className="text-end">
                        <span className="text-white mono-font fw-bold fs-7 d-block">
                          {formatINR(acc.currentBalance)}
                        </span>
                        {isSelected && numAmount > 0 && (
                          <span className="text-emerald mono-font fs-8 fw-semibold">
                            ➔ {formatINR(projectedBalance)}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3. Received From (Person / Source) */}
            <div className="glass-card p-3 mb-3">
              <label className="text-dim fs-8 fw-bold text-uppercase d-flex align-items-center gap-1 mb-1">
                <User size={13} className="text-emerald" />
                <span>Received From (Person / Source)</span>
              </label>
              <div className="ios-input-group mb-2">
                <input
                  type="text"
                  className="ios-input fs-7"
                  placeholder="e.g. Anbu, Amazon, Google Pay, Freelance"
                  value={sourceOrRecipient}
                  onChange={e => setSourceOrRecipient(e.target.value)}
                  required
                />
              </div>

              {/* Quick Chip for Anbu */}
              <div className="d-flex gap-1.5 flex-wrap">
                <button
                  type="button"
                  className={`ios-chip py-1 px-2 ${sourceOrRecipient.toLowerCase().includes('anbu') ? 'active' : ''}`}
                  onClick={() => {
                    setSourceOrRecipient('Anbu');
                    setCategory('Movie Ticket');
                    setNotes('Movie ticket split payment received from Anbu');
                  }}
                >
                  🎬 Anbu (Movie)
                </button>
                <button
                  type="button"
                  className="ios-chip py-1 px-2"
                  onClick={() => {
                    setSourceOrRecipient('Sinchu');
                    setCategory('Friend Split');
                  }}
                >
                  👥 Sinchu
                </button>
                <button
                  type="button"
                  className="ios-chip py-1 px-2"
                  onClick={() => {
                    setSourceOrRecipient('Siddu');
                    setCategory('Friend Split');
                  }}
                >
                  👥 Siddu
                </button>
              </div>
            </div>

            {/* 4. Inflow Category */}
            <div className="glass-card p-3 mb-3">
              <label className="text-dim fs-8 fw-bold text-uppercase d-flex align-items-center gap-1 mb-2">
                <Tag size={13} className="text-info" />
                <span>Inflow Category</span>
              </label>

              <div className="d-flex gap-1.5 flex-wrap">
                {INFLOW_CATEGORIES.map(cat => (
                  <button
                    key={cat.name}
                    type="button"
                    className={`ios-chip py-1 px-2.5 ${category === cat.name ? 'active' : ''}`}
                    onClick={() => setCategory(cat.name)}
                  >
                    <span className="me-1">{cat.icon}</span>
                    <span>{cat.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 5. Date Received */}
            <div className="glass-card p-3 mb-3">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <label
                  htmlFor="inflow-date-input"
                  className="text-dim fs-8 fw-bold text-uppercase d-flex align-items-center gap-1 mb-0"
                >
                  <Calendar size={13} className="text-emerald" />
                  <span>Date Received</span>
                </label>
                <div className="d-flex gap-1">
                  <button
                    type="button"
                    className={`ios-chip py-1 px-2 ${isToday ? 'active' : ''}`}
                    style={{ fontSize: '11px' }}
                    onClick={setDateToday}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    className={`ios-chip py-1 px-2 ${isYesterday ? 'active' : ''}`}
                    style={{ fontSize: '11px' }}
                    onClick={setDateYesterday}
                  >
                    Yesterday
                  </button>
                </div>
              </div>

              <input
                id="inflow-date-input"
                type="date"
                className="ios-date-picker"
                value={transactionDate}
                onChange={e => setTransactionDate(e.target.value)}
                max={new Date().toISOString().split('T')[0]}
                required
              />
            </div>

              {/* 6. Optional Notes */}
              <div className="mb-2">
                <div className="ios-input-group">
                  <input
                    type="text"
                    className="ios-input"
                    placeholder="Optional note / memo (e.g. ticket refund, lunch share)"
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Submit Button (Rule 4: Standard button height 50px, full-width, 16px bold text) */}
            <div className="pt-3 border-top border-white border-opacity-10 mt-auto flex-shrink-0 pb-safe">
              <button
                type="submit"
                className="w-100 fw-bold d-flex align-items-center justify-content-center gap-2 text-white border-0 cursor-pointer transition active:scale-95 shadow-lg"
                style={{
                  height: '50px',
                  borderRadius: '12px',
                  fontSize: '16px',
                  background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                  boxShadow: '0 4px 16px rgba(14, 165, 233, 0.4)'
                }}
                disabled={isSubmitting || numAmount <= 0}
              >
                <Check size={20} className="flex-shrink-0" />
                <span className="text-nowrap">
                  {isSubmitting
                    ? 'Crediting Account...'
                    : `Credit Inflow ${numAmount > 0 ? `(${formatINR(numAmount)})` : ''} → ${selectedAccount?.bankName || 'Account'}`}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
