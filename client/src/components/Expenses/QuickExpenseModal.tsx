import React, { useState, useEffect, useRef } from 'react';
import {
  ExpenseCategory,
  PaymentMethod,
  BankAccount,
  CreateExpenseDTO,
  formatINR,
  formatDateIndian
} from '@expense-tracker/shared';
import {
  X,
  Calendar,
  Zap,
  Check,
  CreditCard,
  Building2,
  Wallet,
  ArrowRight,
  Settings2,
  AlertTriangle
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  categories: ExpenseCategory[];
  paymentMethods: PaymentMethod[];
  bankAccounts?: BankAccount[];
  onSubmit: (dto: CreateExpenseDTO) => Promise<boolean>;
  dailyTarget?: number;
  spentToday?: number;
  onOpenCategoryManager: () => void;
}

export const QuickExpenseModal: React.FC<Props> = ({
  isOpen,
  onClose,
  categories,
  paymentMethods,
  bankAccounts = [],
  onSubmit,
  dailyTarget = 0,
  spentToday = 0,
  onOpenCategoryManager
}) => {
  const [amount, setAmount] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<number>(1);
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState<number>(1);
  const [selectedBankId, setSelectedBankId] = useState<number | undefined>(undefined);
  const [description, setDescription] = useState('');
  const [expenseDate, setExpenseDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const amountInputRef = useRef<HTMLInputElement>(null);

  // Active categories only
  const activeCategories = categories.filter(c => c.isActive !== false);

  // Quick presets
  const presets = [
    { label: '☕ Chai ₹40', amount: 40, cat: 'Tea/Coffee', desc: 'Chai & snacks' },
    { label: '⛽ Petrol ₹300', amount: 300, cat: 'Petrol', desc: 'Bike petrol refill' },
    { label: '🍔 Lunch ₹120', amount: 120, cat: 'Food', desc: 'Lunch meal' },
    { label: '🏠 Grocery ₹500', amount: 500, cat: 'Home Expenses', desc: 'Grocery essentials' }
  ];

  // Default bank resolution
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        amountInputRef.current?.focus();
      }, 100);

      const pm = paymentMethods.find(p => p.id === selectedPaymentMethodId);
      const isCash = pm?.name?.toLowerCase() === 'cash';

      if (isCash) {
        const cashAcc = bankAccounts.find(
          b => b.accountType?.toLowerCase().includes('cash') || b.bankName.toLowerCase().includes('cash')
        );
        if (cashAcc) setSelectedBankId(cashAcc.id);
      } else {
        const primaryAcc = bankAccounts.find(b => b.isPrimarySalary) || bankAccounts[0];
        if (primaryAcc) setSelectedBankId(primaryAcc.id);
      }
    }
  }, [isOpen, selectedPaymentMethodId, paymentMethods, bankAccounts]);

  if (!isOpen) return null;

  const handlePaymentMethodChange = (pmId: number) => {
    setSelectedPaymentMethodId(pmId);
    const pm = paymentMethods.find(p => p.id === pmId);
    const isCash = pm?.name?.toLowerCase() === 'cash';

    if (isCash) {
      const cashAcc = bankAccounts.find(
        b => b.accountType?.toLowerCase().includes('cash') || b.bankName.toLowerCase().includes('cash')
      );
      if (cashAcc) setSelectedBankId(cashAcc.id);
    } else {
      const nonCashAcc = bankAccounts.find(
        b => !b.accountType?.toLowerCase().includes('cash') && !b.bankName.toLowerCase().includes('cash')
      ) || bankAccounts[0];
      if (nonCashAcc) setSelectedBankId(nonCashAcc.id);
    }
  };

  const handlePreset = (presetAmount: number, catName: string, desc: string) => {
    setAmount(presetAmount.toString());
    const matchedCat = activeCategories.find(c => c.name.toLowerCase().includes(catName.toLowerCase()));
    if (matchedCat) setSelectedCategoryId(matchedCat.id);
    setDescription(desc);
  };

  const addAmount = (delta: number) => {
    const current = parseFloat(amount) || 0;
    const next = Math.round((current + delta) * 100) / 100;
    setAmount(next.toString());
  };

  const setDateToday = () => {
    setExpenseDate(new Date().toISOString().split('T')[0]);
  };

  const setDateYesterday = () => {
    const yesterday = new Date(Date.now() - 86400000);
    setExpenseDate(yesterday.toISOString().split('T')[0]);
  };

  const isToday = expenseDate === new Date().toISOString().split('T')[0];
  const isYesterday = expenseDate === new Date(Date.now() - 86400000).toISOString().split('T')[0];

  const numAmount = parseFloat(amount) || 0;
  const selectedCategory = activeCategories.find(c => c.id === selectedCategoryId) || activeCategories[0];
  const selectedPaymentMethod = paymentMethods.find(p => p.id === selectedPaymentMethodId);
  const pmName = selectedPaymentMethod?.name || 'UPI';
  const isCreditCard = pmName.toLowerCase().includes('credit');
  const isCash = pmName.toLowerCase() === 'cash';
  const isBankMode = ['upi', 'debit card', 'net banking'].includes(pmName.toLowerCase());

  // Filter bank accounts for current mode
  const availableAccounts = isCash
    ? bankAccounts.filter(b => b.accountType?.toLowerCase().includes('cash') || b.bankName.toLowerCase().includes('cash'))
    : bankAccounts.filter(b => !b.accountType?.toLowerCase().includes('cash') && !b.bankName.toLowerCase().includes('cash'));

  const selectedAccount = bankAccounts.find(b => b.id === selectedBankId);
  const currentAccBalance = selectedAccount ? Number(selectedAccount.currentBalance) : 0;
  const remainingBalance = Math.round((currentAccBalance - numAmount) * 100) / 100;
  const hasInsufficientFunds = (isBankMode || isCash) && numAmount > 0 && remainingBalance < 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (numAmount <= 0) return;

    setIsSubmitting(true);
    const success = await onSubmit({
      amount: numAmount,
      categoryId: selectedCategoryId,
      paymentMethodId: selectedPaymentMethodId,
      bankAccountId: selectedBankId,
      expenseDate,
      description: description.trim()
    });
    setIsSubmitting(false);

    if (success) {
      if (dailyTarget > 0 && spentToday + numAmount <= dailyTarget) {
        try {
          confetti({
            particleCount: 35,
            spread: 70,
            origin: { y: 0.6 }
          });
        } catch (err) {}
      }
      setAmount('');
      setDescription('');
      onClose();
    }
  };

  return (
    <div className="ios-modal-backdrop" onClick={onClose}>
      <div className="ios-modal-sheet" onClick={e => e.stopPropagation()} style={{ maxWidth: '520px' }}>
        <div className="ios-grab-handle" />

        {/* Modal Header */}
        <div className="d-flex justify-content-between align-items-center mb-2.5">
          <div className="d-flex align-items-center gap-2">
            <div
              className="d-flex align-items-center justify-content-center text-white fw-bold rounded-4 shadow-sm"
              style={{
                width: '36px',
                height: '36px',
                background: 'linear-gradient(135deg, #30d158 0%, #249d42 100%)'
              }}
            >
              <Zap size={18} />
            </div>
            <div>
              <h6 className="text-white fw-bold mb-0">Log Daily Expense</h6>
              <span className="text-dim fs-8">Direct balance deduction & ledger update</span>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-link text-dim p-1"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={22} />
          </button>
        </div>

        {/* 1-Tap Quick Presets */}
        <div className="d-flex align-items-center gap-1.5 overflow-x-auto no-scrollbar pb-2 mb-2.5">
          {presets.map(p => (
            <button
              key={p.label}
              type="button"
              className="ios-chip text-nowrap flex-shrink-0 py-1 px-2.5 fs-8"
              onClick={() => handlePreset(p.amount, p.cat, p.desc)}
            >
              {p.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit}>
          {/* Amount Hero Section */}
          <div className="glass-card p-3 mb-2.5 text-center">
            <div className="d-flex justify-content-between align-items-center mb-1">
              <span className="text-dim fs-8 fw-bold text-uppercase">Amount</span>
              {amount && (
                <button
                  type="button"
                  className="btn btn-sm btn-link text-dim p-0 text-decoration-none fs-8 fw-bold"
                  onClick={() => setAmount('')}
                >
                  Clear
                </button>
              )}
            </div>

            <div className="d-flex align-items-center justify-content-center py-1">
              <span className="mono-font fw-bold text-emerald" style={{ fontSize: '2.4rem', marginRight: '6px', lineHeight: 1 }}>
                ₹
              </span>
              <input
                ref={amountInputRef}
                type="text"
                inputMode="decimal"
                pattern="[0-9]*\.?[0-9]*"
                autoComplete="off"
                className="mono-font fw-bold text-white bg-transparent border-0 p-0 text-start"
                style={{
                  fontSize: '2.6rem',
                  outline: 'none',
                  boxShadow: 'none',
                  letterSpacing: '-0.02em',
                  width: amount ? `${Math.max(2, amount.length + 0.3)}ch` : '3ch',
                  maxWidth: '220px',
                  lineHeight: 1,
                  caretColor: '#30d158'
                }}
                placeholder="0"
                value={amount}
                onChange={e => {
                  const val = e.target.value;
                  if (val === '' || /^\d*\.?\d*$/.test(val)) {
                    setAmount(val);
                  }
                }}
                required
              />
            </div>

            {/* Quick Increment Pills */}
            <div className="d-flex justify-content-center gap-1.5 mt-2">
              <button type="button" className="ios-chip py-1 px-2.5 fs-8" onClick={() => addAmount(50)}>
                +₹50
              </button>
              <button type="button" className="ios-chip py-1 px-2.5 fs-8" onClick={() => addAmount(100)}>
                +₹100
              </button>
              <button type="button" className="ios-chip py-1 px-2.5 fs-8" onClick={() => addAmount(500)}>
                +₹500
              </button>
            </div>
          </div>

          {/* Payment Mode & Bank Account Deduction Section */}
          <div className="glass-card p-3 mb-2.5">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="text-dim fs-8 fw-bold text-uppercase">Payment Mode & Account</span>
              {selectedAccount && (
                <span className="fs-8 text-dim">
                  Bal: <strong className="text-light mono-font">{formatINR(selectedAccount.currentBalance)}</strong>
                </span>
              )}
            </div>

            {/* Payment Method Pills */}
            <div className="d-flex flex-wrap gap-1.5 mb-2.5">
              {paymentMethods.map(pm => (
                <button
                  key={pm.id}
                  type="button"
                  className={`ios-chip py-1 px-2.5 fs-8 ${selectedPaymentMethodId === pm.id ? 'active' : ''}`}
                  onClick={() => handlePaymentMethodChange(pm.id)}
                >
                  {pm.name === 'Credit Card' && <CreditCard size={12} className="me-1" />}
                  {pm.name === 'Cash' && <Wallet size={12} className="me-1" />}
                  {(pm.name === 'UPI' || pm.name === 'Net Banking' || pm.name === 'Debit Card') && (
                    <Building2 size={12} className="me-1" />
                  )}
                  {pm.name}
                </button>
              ))}
            </div>

            {/* Account Selector for Bank Modes */}
            {(isBankMode || (isCash && availableAccounts.length > 0)) && (
              <div className="pt-2 border-top border-white border-opacity-10">
                <span className="text-dim fs-8 d-block mb-1.5">
                  {isCash ? 'Cash Wallet' : 'Deduct From Bank Account'}:
                </span>
                <div className="row g-2 mb-2">
                  {availableAccounts.map(acc => {
                    const isSelected = selectedBankId === acc.id;
                    const bal = Number(acc.currentBalance);
                    const after = Math.round((bal - numAmount) * 100) / 100;

                    return (
                      <div key={acc.id} className={availableAccounts.length === 1 ? 'col-12' : 'col-6'}>
                        <div
                          className={`p-2 rounded-3 text-start cursor-pointer border transition-all ${
                            isSelected
                              ? 'border-emerald bg-emerald bg-opacity-10 text-white'
                              : 'border-white border-opacity-10 bg-white bg-opacity-5 text-light'
                          }`}
                          onClick={() => setSelectedBankId(acc.id)}
                          style={{ cursor: 'pointer' }}
                        >
                          <div className="d-flex justify-content-between align-items-center">
                            <span className="fw-bold fs-8 text-truncate">{acc.bankName}</span>
                            {acc.isPrimarySalary && (
                              <span className="badge-soft badge-soft-success py-0 px-1" style={{ fontSize: '8px' }}>
                                Salary
                              </span>
                            )}
                          </div>
                          <div className="d-flex justify-content-between align-items-center mt-1">
                            <span className="text-dim fs-8">Current:</span>
                            <span className="mono-font fw-semibold fs-8">{formatINR(acc.currentBalance)}</span>
                          </div>
                          {numAmount > 0 && isSelected && (
                            <div className="d-flex justify-content-between align-items-center mt-0.5 pt-0.5 border-top border-white border-opacity-10">
                              <span className="text-dim fs-8">After:</span>
                              <span className={`mono-font fw-bold fs-8 ${after < 0 ? 'text-danger' : 'text-emerald'}`}>
                                {formatINR(after)}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Credit Card Info */}
            {isCreditCard && (
              <div className="p-2 rounded-3 bg-warning bg-opacity-10 border border-warning border-opacity-25 fs-8 text-warning d-flex align-items-center gap-1.5">
                <CreditCard size={14} className="flex-shrink-0" />
                <span>Added to active credit card dues (settled upon monthly statement bill payment).</span>
              </div>
            )}

            {/* Insufficient Funds Warning */}
            {hasInsufficientFunds && (
              <div className="p-2 rounded-3 bg-danger bg-opacity-10 border border-danger border-opacity-25 fs-8 text-danger d-flex align-items-center gap-1.5 mt-2">
                <AlertTriangle size={14} className="flex-shrink-0" />
                <span>Warning: Expense exceeds current balance ({formatINR(currentAccBalance)}).</span>
              </div>
            )}
          </div>

          {/* Categories Grid (Clean & Non-truncated) */}
          <div className="glass-card p-3 mb-2.5">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="text-dim fs-8 fw-bold text-uppercase">
                Category: <span className="text-emerald">{selectedCategory?.icon} {selectedCategory?.name}</span>
              </span>
              <button
                type="button"
                className="btn btn-sm btn-link text-emerald p-0 text-decoration-none fs-8 fw-bold d-flex align-items-center gap-1"
                onClick={() => {
                  onClose();
                  onOpenCategoryManager();
                }}
              >
                <Settings2 size={12} /> Edit
              </button>
            </div>

            <div className="d-flex flex-wrap gap-1.5" style={{ maxHeight: '140px', overflowY: 'auto' }}>
              {activeCategories.map(cat => {
                const isSelected = selectedCategoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    className={`btn btn-sm rounded-3 py-1 px-2.5 fs-8 d-flex align-items-center gap-1 text-nowrap transition-all ${
                      isSelected
                        ? 'btn-success fw-bold text-white shadow-sm'
                        : 'btn-outline-secondary text-light border-opacity-25'
                    }`}
                    style={isSelected ? { background: 'linear-gradient(135deg, #30d158 0%, #249d42 100%)', border: 'none' } : {}}
                    onClick={() => setSelectedCategoryId(cat.id)}
                  >
                    <span>{cat.icon}</span>
                    <span>{cat.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Date & Note Inline Group */}
          <div className="glass-card p-2.5 mb-3">
            <div className="row g-2 align-items-center">
              <div className="col-12 col-sm-6">
                <div className="d-flex align-items-center gap-1.5">
                  <Calendar size={14} className="text-emerald flex-shrink-0" />
                  <input
                    type="date"
                    className="form-control form-control-sm form-control-custom mono-font fs-8 py-1"
                    value={expenseDate}
                    onChange={e => setExpenseDate(e.target.value)}
                    max={new Date().toISOString().split('T')[0]}
                    required
                  />
                  <button
                    type="button"
                    className={`ios-chip py-0.5 px-2 fs-8 text-nowrap ${isToday ? 'active' : ''}`}
                    onClick={setDateToday}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    className={`ios-chip py-0.5 px-2 fs-8 text-nowrap ${isYesterday ? 'active' : ''}`}
                    onClick={setDateYesterday}
                  >
                    Y'day
                  </button>
                </div>
              </div>
              <div className="col-12 col-sm-6">
                <input
                  type="text"
                  className="form-control form-control-sm form-control-custom fs-8 py-1"
                  placeholder="Note / description (e.g. Swiggy, tea)"
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Submit Action Button */}
          <button
            type="submit"
            className="btn btn-success btn-lg w-100 py-2.5 fw-bold rounded-4 d-flex align-items-center justify-content-center gap-2"
            style={{
              background: 'linear-gradient(135deg, #30d158 0%, #249d42 100%)',
              border: 'none',
              boxShadow: '0 8px 24px rgba(48, 209, 88, 0.4)',
              fontSize: '14px'
            }}
            disabled={isSubmitting || numAmount <= 0}
          >
            <Check size={18} />
            <span>
              {isSubmitting
                ? 'Processing...'
                : numAmount > 0
                ? `Deduct ${formatINR(numAmount)} from ${selectedAccount ? selectedAccount.bankName : pmName}`
                : 'Enter Amount'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
};
