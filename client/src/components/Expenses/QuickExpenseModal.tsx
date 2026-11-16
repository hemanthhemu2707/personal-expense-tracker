import React, { useState, useEffect, useRef } from 'react';
import {
  Expense,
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
  Settings2,
  AlertTriangle,
  Pencil
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  categories: ExpenseCategory[];
  paymentMethods: PaymentMethod[];
  bankAccounts?: BankAccount[];
  onSubmit: (dto: CreateExpenseDTO) => Promise<boolean>;
  onUpdate?: (id: number, dto: CreateExpenseDTO) => Promise<boolean>;
  expenseToEdit?: Expense | null;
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
  onUpdate,
  expenseToEdit,
  dailyTarget = 0,
  spentToday = 0,
  onOpenCategoryManager
}) => {
  const isEditMode = Boolean(expenseToEdit);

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

  // Quick presets (only for fresh Add mode)
  const presets = [
    { label: '☕ Chai ₹40', amount: 40, cat: 'Tea/Coffee', desc: 'Chai & snacks' },
    { label: '⛽ Petrol ₹300', amount: 300, cat: 'Petrol', desc: 'Bike petrol' },
    { label: '🍔 Lunch ₹120', amount: 120, cat: 'Food', desc: 'Lunch meal' },
    { label: '🏠 Grocery ₹500', amount: 500, cat: 'Home Expenses', desc: 'Grocery essentials' }
  ];

  const wasOpenRef = useRef(false);
  const prevExpenseIdRef = useRef<number | undefined>(undefined);

  // Prefill or reset state only on initial modal open or switching edit expense
  useEffect(() => {
    const isOpening = isOpen && !wasOpenRef.current;
    const isSwitchingExpense = isOpen && expenseToEdit?.id !== prevExpenseIdRef.current;

    if (isOpening || isSwitchingExpense) {
      if (expenseToEdit) {
        setAmount(expenseToEdit.amount.toString());
        setSelectedCategoryId(expenseToEdit.categoryId);
        setSelectedPaymentMethodId(expenseToEdit.paymentMethodId);
        setSelectedBankId(expenseToEdit.bankAccountId);
        setExpenseDate(expenseToEdit.expenseDate || new Date().toISOString().split('T')[0]);
        setDescription(expenseToEdit.description || '');
      } else {
        setAmount('');
        setDescription('');
        setExpenseDate(new Date().toISOString().split('T')[0]);
        if (activeCategories.length > 0) setSelectedCategoryId(activeCategories[0].id);

        // Auto-select primary salary account
        const primaryAcc = bankAccounts.find(b => b.isPrimarySalary) || bankAccounts[0];
        if (primaryAcc) setSelectedBankId(primaryAcc.id);
        const upiPm = paymentMethods.find(p => p.name?.toLowerCase() === 'upi') || paymentMethods[0];
        if (upiPm) setSelectedPaymentMethodId(upiPm.id);
      }

      setTimeout(() => {
        amountInputRef.current?.focus();
      }, 100);
    }

    wasOpenRef.current = isOpen;
    prevExpenseIdRef.current = expenseToEdit?.id;
  }, [isOpen, expenseToEdit]);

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

  const handleAccountSelect = (acc: BankAccount) => {
    setSelectedBankId(acc.id);
    const isCash = acc.accountType?.toLowerCase().includes('cash') || acc.bankName.toLowerCase().includes('cash');
    if (isCash) {
      const cashPm = paymentMethods.find(p => p.name?.toLowerCase() === 'cash');
      if (cashPm) setSelectedPaymentMethodId(cashPm.id);
    } else {
      const upiPm = paymentMethods.find(p => p.name?.toLowerCase() === 'upi') || paymentMethods[0];
      if (upiPm) setSelectedPaymentMethodId(upiPm.id);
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

  const selectedAccount = bankAccounts.find(b => b.id === selectedBankId);
  const currentAccBalance = selectedAccount ? Number(selectedAccount.currentBalance) : 0;
  const remainingBalance = Math.round((currentAccBalance - numAmount) * 100) / 100;
  const hasInsufficientFunds = !isCreditCard && numAmount > 0 && remainingBalance < 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (numAmount <= 0) return;

    setIsSubmitting(true);
    let success = false;

    if (isEditMode && expenseToEdit && onUpdate) {
      success = await onUpdate(expenseToEdit.id, {
        amount: numAmount,
        categoryId: selectedCategoryId,
        paymentMethodId: selectedPaymentMethodId,
        bankAccountId: selectedBankId,
        expenseDate,
        description: description.trim()
      });
    } else {
      success = await onSubmit({
        amount: numAmount,
        categoryId: selectedCategoryId,
        paymentMethodId: selectedPaymentMethodId,
        bankAccountId: selectedBankId,
        expenseDate,
        description: description.trim()
      });
    }

    setIsSubmitting(false);

    if (success) {
      if (!isEditMode && dailyTarget > 0 && spentToday + numAmount <= dailyTarget) {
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

        {/* Modal Header */}
        <div className="d-flex justify-content-between align-items-center mb-2 flex-shrink-0">
          <div className="d-flex align-items-center gap-2">
            <div
              className="d-flex align-items-center justify-content-center text-white fw-bold rounded-4 shadow-sm"
              style={{
                width: '36px',
                height: '36px',
                background: isEditMode
                  ? 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)'
                  : 'linear-gradient(135deg, #30d158 0%, #249d42 100%)'
              }}
            >
              {isEditMode ? <Pencil size={18} /> : <Zap size={18} />}
            </div>
            <div>
              <div className="d-flex align-items-center gap-1.5">
                <h6 className="text-white fw-bold mb-0">
                  {isEditMode ? 'Edit Expense Record' : 'Log Daily Expense'}
                </h6>
                {isEditMode && (
                  <span className="badge-soft badge-soft-info py-0 px-1.5 fs-8">
                    #{expenseToEdit?.id}
                  </span>
                )}
              </div>
              <span className="text-dim fs-8">
                {isEditMode ? 'Modify amount, category or payment account' : 'Instant balance deduction & audit log'}
              </span>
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

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="d-flex flex-column flex-grow-1 overflow-hidden" style={{ minHeight: 0 }}>
          <div className="overflow-y-auto pe-1 flex-grow-1" style={{ minHeight: 0, paddingBottom: '16px' }}>
            {/* Quick Presets (Only in Add mode when empty) */}
            {!isEditMode && !amount && (
              <div className="d-flex align-items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 mb-2">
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
            )}

            {/* Amount Section */}
            <div className="glass-card p-3 mb-2 text-center position-relative">
              <div className="d-flex justify-content-between align-items-center mb-0.5">
                <span className="text-dim fs-8 fw-bold text-uppercase">Amount (₹)</span>
                {amount && (
                  <button
                    type="button"
                    className="btn btn-sm btn-link text-dim p-0 text-decoration-none fs-8 fw-semibold"
                    onClick={() => setAmount('')}
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="d-flex align-items-center justify-content-center py-1">
                <span
                  className="mono-font fw-bold text-emerald"
                  style={{ fontSize: '2.4rem', marginRight: '4px', lineHeight: 1 }}
                >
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
                    fontSize: '2.5rem',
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
              <div className="d-flex justify-content-center gap-1.5 mt-1">
                <button type="button" className="ios-chip py-0.5 px-2.5 fs-8" onClick={() => addAmount(50)}>
                  +₹50
                </button>
                <button type="button" className="ios-chip py-0.5 px-2.5 fs-8" onClick={() => addAmount(100)}>
                  +₹100
                </button>
                <button type="button" className="ios-chip py-0.5 px-2.5 fs-8" onClick={() => addAmount(500)}>
                  +₹500
                </button>
              </div>
            </div>

            {/* Consolidated Account & Payment Mode Section */}
            <div className="glass-card p-3 mb-2">
              <div className="d-flex justify-content-between align-items-center mb-1.5">
                <span className="text-dim fs-8 fw-bold text-uppercase">Payment Source</span>
                {selectedAccount && !isCreditCard && (
                  <span className="fs-8 text-dim">
                    Bal: <strong className="text-light mono-font">{formatINR(selectedAccount.currentBalance)}</strong>
                  </span>
                )}
              </div>

              {/* Account Quick Pills (Single-Tap Bank / Cash Selection) */}
              <div className="d-flex flex-wrap gap-1.5 mb-2">
                {bankAccounts.map(acc => {
                  const isSelected = selectedBankId === acc.id && !isCreditCard;
                  const isCash = acc.accountType?.toLowerCase().includes('cash') || acc.bankName.toLowerCase().includes('cash');

                  return (
                    <button
                      key={acc.id}
                      type="button"
                      className={`btn btn-sm rounded-3 py-1 px-2.5 fs-8 d-flex align-items-center gap-1 text-nowrap transition-all ${
                        isSelected
                          ? 'btn-success fw-bold text-white shadow-sm'
                          : 'btn-outline-secondary text-light border-opacity-25'
                      }`}
                      style={isSelected ? { background: 'linear-gradient(135deg, #30d158 0%, #249d42 100%)', border: 'none' } : {}}
                      onClick={() => handleAccountSelect(acc)}
                    >
                      {isCash ? <Wallet size={12} /> : <Building2 size={12} />}
                      <span>{acc.bankName}</span>
                      <span className="mono-font fs-8 opacity-75">({formatINR(acc.currentBalance)})</span>
                    </button>
                  );
                })}

                {/* Credit Card Option */}
                {paymentMethods.some(p => p.name === 'Credit Card') && (
                  <button
                    type="button"
                    className={`btn btn-sm rounded-3 py-1 px-2.5 fs-8 d-flex align-items-center gap-1 text-nowrap transition-all ${
                      isCreditCard
                        ? 'btn-warning fw-bold text-dark shadow-sm'
                        : 'btn-outline-secondary text-light border-opacity-25'
                    }`}
                    onClick={() => {
                      const cc = paymentMethods.find(p => p.name === 'Credit Card');
                      if (cc) setSelectedPaymentMethodId(cc.id);
                    }}
                  >
                    <CreditCard size={12} />
                    <span>Credit Card</span>
                  </button>
                )}
              </div>

              {/* Live Balance Deduction Pill */}
              {selectedAccount && !isCreditCard && numAmount > 0 && (
                <div className="p-2 rounded-3 bg-white bg-opacity-5 border border-white border-opacity-10 fs-8 d-flex justify-content-between align-items-center">
                  <span className="text-dim">
                    Deducting from <strong className="text-white">{selectedAccount.bankName}</strong>:
                  </span>
                  <div className="d-flex align-items-center gap-1.5 mono-font">
                    <span className="text-danger">-{formatINR(numAmount)}</span>
                    <span className="text-dim">→</span>
                    <span className={`fw-bold ${remainingBalance < 0 ? 'text-danger' : 'text-emerald'}`}>
                      {formatINR(remainingBalance)}
                    </span>
                  </div>
                </div>
              )}

              {/* Credit Card Notice */}
              {isCreditCard && (
                <div className="p-2 rounded-3 bg-warning bg-opacity-10 border border-warning border-opacity-20 fs-8 text-warning d-flex align-items-center gap-1.5">
                  <CreditCard size={13} className="flex-shrink-0" />
                  <span>Added to credit card dues. Doesn't deduct liquid cash now.</span>
                </div>
              )}

              {/* Insufficient Funds Warning */}
              {hasInsufficientFunds && (
                <div className="p-2 rounded-3 bg-danger bg-opacity-10 border border-danger border-opacity-25 fs-8 text-danger d-flex align-items-center gap-1.5 mt-1.5">
                  <AlertTriangle size={13} className="flex-shrink-0" />
                  <span>Warning: Exceeds balance ({formatINR(currentAccBalance)}).</span>
                </div>
              )}
            </div>

            {/* Category Selection */}
            <div className="glass-card p-3 mb-2">
              <div className="d-flex justify-content-between align-items-center mb-1.5">
                <span className="text-dim fs-8 fw-bold text-uppercase">
                  Category: <span className="text-emerald">{selectedCategory?.icon} {selectedCategory?.name}</span>
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-link text-emerald p-0 text-decoration-none fs-8 fw-semibold d-flex align-items-center gap-1"
                  onClick={() => {
                    onClose();
                    onOpenCategoryManager();
                  }}
                >
                  <Settings2 size={12} /> Edit
                </button>
              </div>

              <div className="d-flex flex-wrap gap-1.5" style={{ maxHeight: '135px', overflowY: 'auto' }}>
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

            {/* Date & Note Group */}
            <div className="glass-card p-2.5">
              <div className="row g-2 align-items-center">
                <div className="col-12 col-sm-6">
                  <div className="d-flex align-items-center gap-1.5">
                    <Calendar size={13} className="text-emerald flex-shrink-0" />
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
          </div>

          {/* Sticky Bottom Action Footer (Never Hidden on Mobile) */}
          <div
            className="pt-2 border-top border-white border-opacity-10 mt-auto flex-shrink-0"
            style={{
              paddingBottom: 'max(12px, env(safe-area-inset-bottom, 12px))'
            }}
          >
            <button
              type="submit"
              className="btn btn-success btn-lg w-100 py-2.5 fw-bold rounded-4 d-flex align-items-center justify-content-center gap-2 shadow-lg"
              style={{
                background: isEditMode
                  ? 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)'
                  : 'linear-gradient(135deg, #30d158 0%, #249d42 100%)',
                border: 'none',
                boxShadow: isEditMode
                  ? '0 6px 20px rgba(14, 165, 233, 0.4)'
                  : '0 6px 20px rgba(48, 209, 88, 0.4)',
                fontSize: '14px'
              }}
              disabled={isSubmitting || numAmount <= 0}
            >
              <Check size={18} />
              <span>
                {isSubmitting
                  ? 'Saving...'
                  : isEditMode
                  ? `Save Changes (${formatINR(numAmount)})`
                  : numAmount > 0
                  ? `Deduct ${formatINR(numAmount)} from ${selectedAccount ? selectedAccount.bankName : pmName}`
                  : 'Enter Amount'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
