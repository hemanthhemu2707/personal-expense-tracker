import React, { useState, useEffect, useRef } from 'react';
import { ExpenseCategory, PaymentMethod, CreateExpenseDTO, formatINR, formatDateIndian } from '@expense-tracker/shared';
import { X, Calendar, Zap, Check, CreditCard, Sparkles, Settings2, Plus } from 'lucide-react';
import confetti from 'canvas-confetti';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  categories: ExpenseCategory[];
  paymentMethods: PaymentMethod[];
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
  onSubmit,
  dailyTarget = 0,
  spentToday = 0,
  onOpenCategoryManager
}) => {
  const [amount, setAmount] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<number>(1);
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState<number>(1);
  const [description, setDescription] = useState('');
  const [expenseDate, setExpenseDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const amountInputRef = useRef<HTMLInputElement>(null);

  // Active categories only
  const activeCategories = categories.filter(c => c.isActive !== false);

  // Frequent 4 pinned categories
  const pinnedCatNames = ['Food', 'Tea/Coffee', 'Petrol', 'Travel'];
  const pinnedCategories = activeCategories.filter(c => pinnedCatNames.includes(c.name));
  const otherCategories = activeCategories.filter(c => !pinnedCatNames.includes(c.name));

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        amountInputRef.current?.focus();
      }, 120);
    }
  }, [isOpen]);

  if (!isOpen) return null;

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) return;

    setIsSubmitting(true);
    const success = await onSubmit({
      amount: numAmount,
      categoryId: selectedCategoryId,
      paymentMethodId: selectedPaymentMethodId,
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

  const selectedCategory = activeCategories.find(c => c.id === selectedCategoryId) || activeCategories[0];
  const selectedPaymentMethod = paymentMethods.find(p => p.id === selectedPaymentMethodId);
  const isCreditCard = selectedPaymentMethod?.name?.toLowerCase().includes('credit');

  return (
    <div className="ios-modal-backdrop" onClick={onClose}>
      <div className="ios-modal-sheet" onClick={e => e.stopPropagation()}>
        <div className="ios-grab-handle" />

        {/* Header */}
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div className="d-flex align-items-center gap-2">
            <div
              className="d-flex align-items-center justify-content-center text-white fw-bold rounded-4 shadow-sm"
              style={{
                width: '38px',
                height: '38px',
                background: 'linear-gradient(135deg, #30d158 0%, #249d42 100%)'
              }}
            >
              <Zap size={20} />
            </div>
            <div>
              <h5 className="text-white fw-bold mb-0">Log Daily Expense</h5>
              <span className="text-dim fs-8">&lt; 5-10 second ultra-fast entry</span>
            </div>
          </div>
          <button className="btn btn-sm btn-link text-dim p-0" onClick={onClose}>
            <X size={22} />
          </button>
        </div>

        {/* Quick Presets Bar */}
        <div className="d-flex align-items-center gap-2 overflow-x-auto pb-2 mb-3">
          <span className="text-dim fs-8 fw-bold text-uppercase flex-shrink-0">1-Tap:</span>
          <button
            type="button"
            className="ios-chip"
            onClick={() => handlePreset(40, 'Tea/Coffee', 'Chai & snacks')}
          >
            ☕ Chai ₹40
          </button>
          <button
            type="button"
            className="ios-chip"
            onClick={() => handlePreset(300, 'Petrol', 'Bike petrol refill')}
          >
            ⛽ Petrol ₹300
          </button>
          <button
            type="button"
            className="ios-chip"
            onClick={() => handlePreset(120, 'Food', 'Lunch meal')}
          >
            🍔 Lunch ₹120
          </button>
          <button
            type="button"
            className="ios-chip"
            onClick={() => handlePreset(500, 'Home Expenses', 'Daily grocery essentials')}
          >
            🏠 Grocery ₹500
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* 1. Large Amount Input (Numeric Keypad on Mobile) */}
          <div className="glass-card p-3 mb-3 text-center">
            <div className="d-flex justify-content-between align-items-center mb-1">
              <label className="text-dim fs-8 fw-bold text-uppercase mb-0">
                Amount (₹)
              </label>
              {amount ? (
                <button
                  type="button"
                  className="btn btn-sm btn-link text-dim p-0 text-decoration-none fs-8 fw-bold"
                  onClick={() => setAmount('')}
                >
                  Clear
                </button>
              ) : null}
            </div>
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
                autoCorrect="off"
                spellCheck={false}
                className="mono-font fw-bold text-white bg-transparent border-0 p-0 text-start"
                style={{
                  fontSize: '2.8rem',
                  outline: 'none',
                  boxShadow: 'none',
                  letterSpacing: '-0.02em',
                  width: amount ? `${Math.max(2, amount.length + 0.3)}ch` : '3ch',
                  maxWidth: '240px',
                  lineHeight: 1,
                  caretColor: '#30d158'
                }}
                placeholder="0"
                value={amount}
                onChange={e => {
                  const val = e.target.value;
                  // Allow numbers and at most one decimal point
                  if (val === '' || /^\d*\.?\d*$/.test(val)) {
                    setAmount(val);
                  }
                }}
                required
              />
            </div>

            {/* Quick Increment Chips */}
            <div className="d-flex justify-content-center gap-2 mt-2">
              <button
                type="button"
                className="ios-chip py-1 px-3"
                onClick={() => addAmount(50)}
              >
                +₹50
              </button>
              <button
                type="button"
                className="ios-chip py-1 px-3"
                onClick={() => addAmount(100)}
              >
                +₹100
              </button>
              <button
                type="button"
                className="ios-chip py-1 px-3"
                onClick={() => addAmount(500)}
              >
                +₹500
              </button>
            </div>
          </div>

          {/* 2. DEDICATED iOS DATE PICKER (ALWAYS VISIBLE INPUT FIELD) */}
          <div className="glass-card p-3 mb-3">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <label
                htmlFor="expense-date-input"
                className="text-dim fs-8 fw-bold text-uppercase d-flex align-items-center gap-1 mb-0"
                style={{ cursor: 'pointer' }}
              >
                <Calendar size={14} className="text-emerald" />
                <span>Expense Date</span>
              </label>

              {/* Quick Date Chips */}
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

            {/* Prominent Direct Date Input */}
            <div className="position-relative">
              <input
                id="expense-date-input"
                type="date"
                className="ios-date-picker"
                value={expenseDate}
                onChange={e => setExpenseDate(e.target.value)}
                max={new Date().toISOString().split('T')[0]}
                required
              />
            </div>

            <div className="d-flex justify-content-between align-items-center mt-2 px-1">
              <span className="text-dim fs-8">Selected:</span>
              <span className="mono-font fs-8 fw-bold text-emerald">
                {formatDateIndian(expenseDate)} {isToday ? '• Today' : isYesterday ? '• Yesterday' : ''}
              </span>
            </div>
          </div>

          {/* 3. Pinned & Full Category Grid + EDIT CATEGORY SHORTCUT */}
          <div className="glass-card p-3 mb-3">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="text-dim fs-8 fw-bold text-uppercase">
                Category ({selectedCategory?.icon} {selectedCategory?.name})
              </span>

              {/* Direct Category Edit Action */}
              <button
                type="button"
                className="btn btn-sm btn-link text-emerald p-0 text-decoration-none fs-8 fw-bold d-flex align-items-center gap-1"
                onClick={() => {
                  onClose();
                  onOpenCategoryManager();
                }}
              >
                <Settings2 size={13} /> Edit Categories
              </button>
            </div>

            {/* Pinned 4 Categories */}
            <div className="row g-2 mb-2">
              {pinnedCategories.map(cat => (
                <div key={cat.id} className="col-3">
                  <div
                    className={`category-chip-btn ${selectedCategoryId === cat.id ? 'selected' : ''}`}
                    onClick={() => setSelectedCategoryId(cat.id)}
                  >
                    <div className="fs-3">{cat.icon}</div>
                    <div className="category-chip-title">{cat.name.replace('/', ' / ')}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Other Categories */}
            <div className="row g-2 overflow-y-auto" style={{ maxHeight: '110px' }}>
              {otherCategories.map(cat => (
                <div key={cat.id} className="col-4 col-sm-3">
                  <div
                    className={`category-chip-btn py-1 px-2 ${selectedCategoryId === cat.id ? 'selected' : ''}`}
                    onClick={() => setSelectedCategoryId(cat.id)}
                  >
                    <span className="fs-6 me-1">{cat.icon}</span>
                    <span className="fs-8">{cat.name}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 4. Payment Mode */}
          <div className="mb-3">
            <label className="text-dim fs-8 fw-bold text-uppercase mb-2 d-block">
              Payment Mode
            </label>
            <div className="d-flex flex-wrap gap-2">
              {paymentMethods.map(pm => (
                <button
                  key={pm.id}
                  type="button"
                  className={`ios-chip ${selectedPaymentMethodId === pm.id ? 'active' : ''}`}
                  onClick={() => setSelectedPaymentMethodId(pm.id)}
                >
                  {pm.name === 'Credit Card' && <CreditCard size={13} className="me-1" />}
                  {pm.name}
                </button>
              ))}
            </div>
            {isCreditCard && (
              <span className="text-warning fs-8 mt-2 d-block">
                ℹ️ Credit card spend recorded. Paying credit card bill will not double-count expense.
              </span>
            )}
          </div>

          {/* 5. Optional Note */}
          <div className="mb-3">
            <div className="ios-input-group">
              <input
                type="text"
                className="ios-input"
                placeholder="Description / note (e.g. Swiggy, grocery)"
                value={description}
                onChange={e => setDescription(e.target.value)}
              />
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            className="btn btn-success btn-lg w-100 py-3 fw-bold rounded-4 d-flex align-items-center justify-content-center gap-2"
            style={{
              background: 'linear-gradient(135deg, #30d158 0%, #249d42 100%)',
              border: 'none',
              boxShadow: '0 8px 24px rgba(48, 209, 88, 0.4)'
            }}
            disabled={isSubmitting}
          >
            <Check size={20} />
            {isSubmitting ? 'Logging...' : `Log ${amount ? formatINR(amount) : 'Expense'}`}
          </button>
        </form>
      </div>
    </div>
  );
};
