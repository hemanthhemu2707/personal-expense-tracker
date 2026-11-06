import React, { useState, useEffect, useRef } from 'react';
import { ExpenseCategory, PaymentMethod, CreateExpenseDTO, formatINR } from '@expense-tracker/shared';
import { X, Calendar, Zap, Check, CreditCard, Sparkles } from 'lucide-react';
import confetti from 'canvas-confetti';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  categories: ExpenseCategory[];
  paymentMethods: PaymentMethod[];
  onSubmit: (dto: CreateExpenseDTO) => Promise<boolean>;
  dailyTarget?: number;
  spentToday?: number;
}

export const QuickExpenseModal: React.FC<Props> = ({
  isOpen,
  onClose,
  categories,
  paymentMethods,
  onSubmit,
  dailyTarget = 0,
  spentToday = 0
}) => {
  const [amount, setAmount] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<number>(1);
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState<number>(1);
  const [description, setDescription] = useState('');
  const [expenseDate, setExpenseDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const amountInputRef = useRef<HTMLInputElement>(null);

  // Frequent 4 pinned categories: Food (1), Tea/Coffee (2), Petrol (3), Travel (4)
  const pinnedCatNames = ['Food', 'Tea/Coffee', 'Petrol', 'Travel'];
  const pinnedCategories = categories.filter(c => pinnedCatNames.includes(c.name));
  const otherCategories = categories.filter(c => !pinnedCatNames.includes(c.name));

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        amountInputRef.current?.focus();
      }, 100);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Quick Preset Handlers
  const handlePreset = (presetAmount: number, catName: string, desc: string) => {
    setAmount(presetAmount.toString());
    const matchedCat = categories.find(c => c.name.toLowerCase().includes(catName.toLowerCase()));
    if (matchedCat) setSelectedCategoryId(matchedCat.id);
    setDescription(desc);
  };

  const handleDateToggle = (isToday: boolean) => {
    if (isToday) {
      setExpenseDate(new Date().toISOString().split('T')[0]);
    } else {
      const yesterday = new Date(Date.now() - 86400000);
      setExpenseDate(yesterday.toISOString().split('T')[0]);
    }
  };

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
      // Trigger motivational celebratory burst if under budget
      if (dailyTarget > 0 && spentToday + numAmount <= dailyTarget) {
        try {
          confetti({
            particleCount: 35,
            spread: 70,
            origin: { y: 0.6 }
          });
        } catch (err) {}
      }
      // Reset form
      setAmount('');
      setDescription('');
      onClose();
    }
  };

  const selectedCategory = categories.find(c => c.id === selectedCategoryId);
  const selectedPaymentMethod = paymentMethods.find(p => p.id === selectedPaymentMethodId);
  const isCreditCard = selectedPaymentMethod?.name?.toLowerCase().includes('credit');

  return (
    <div
      className="modal show d-block"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.75)', backdropFilter: 'blur(8px)', zIndex: 1050 }}
      onClick={onClose}
    >
      <div
        className="modal-dialog modal-dialog-centered modal-lg"
        onClick={e => e.stopPropagation()}
      >
        <div className="modal-content glass-card border-0 p-3 p-md-4">
          {/* Header */}
          <div className="d-flex justify-content-between align-items-center mb-3">
            <div className="d-flex align-items-center gap-2">
              <div className="p-2 rounded-3 bg-success bg-opacity-20 text-success">
                <Zap size={20} />
              </div>
              <h5 className="modal-title fw-bold text-white mb-0">Quick Expense Entry</h5>
            </div>
            <button
              type="button"
              className="btn btn-sm btn-link text-dim p-0"
              onClick={onClose}
            >
              <X size={22} />
            </button>
          </div>

          {/* Quick Presets Bar (<1-Tap Entry) */}
          <div className="d-flex align-items-center gap-2 overflow-x-auto pb-2 mb-3">
            <span className="text-dim fs-8 fw-bold text-uppercase flex-shrink-0">Presets:</span>
            <button
              type="button"
              className="preset-pill"
              onClick={() => handlePreset(40, 'Tea/Coffee', 'Chai & snacks')}
            >
              ☕ Chai ₹40
            </button>
            <button
              type="button"
              className="preset-pill"
              onClick={() => handlePreset(300, 'Petrol', 'Bike petrol refill')}
            >
              ⛽ Petrol ₹300
            </button>
            <button
              type="button"
              className="preset-pill"
              onClick={() => handlePreset(120, 'Food', 'Lunch meal')}
            >
              🍔 Lunch ₹120
            </button>
            <button
              type="button"
              className="preset-pill"
              onClick={() => handlePreset(500, 'Home Expenses', 'Daily grocery essentials')}
            >
              🏠 Grocery ₹500
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            {/* 1. Large Amount Input */}
            <div className="mb-3 text-center">
              <label className="text-dim fs-7 fw-bold text-uppercase mb-1 d-block">
                Enter Amount (₹)
              </label>
              <div className="position-relative d-inline-block w-100">
                <span
                  className="position-absolute fs-2 fw-bold text-emerald"
                  style={{ left: '20px', top: '10px' }}
                >
                  ₹
                </span>
                <input
                  ref={amountInputRef}
                  type="number"
                  step="any"
                  className="form-control form-control-lg form-control-custom mono-font text-center fw-bold text-white"
                  style={{ fontSize: '2.5rem', paddingLeft: '50px', letterSpacing: '-0.03em' }}
                  placeholder="0.00"
                  value={amount}
                  onChange={e => setAmount(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* 2. Pinned & Full Category Grid */}
            <div className="mb-3">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <label className="text-dim fs-8 fw-bold text-uppercase mb-0">
                  Select Category
                </label>
                <span className="fs-8 text-emerald fw-bold">
                  Selected: {selectedCategory?.icon} {selectedCategory?.name}
                </span>
              </div>

              {/* Pinned Top 4 Categories */}
              <div className="row g-2 mb-2">
                {pinnedCategories.map(cat => (
                  <div key={cat.id} className="col-3">
                    <div
                      className={`category-chip-btn ${
                        selectedCategoryId === cat.id ? 'selected' : ''
                      }`}
                      onClick={() => setSelectedCategoryId(cat.id)}
                    >
                      <div className="fs-4">{cat.icon}</div>
                      <div className="fs-8 text-truncate mt-1">{cat.name}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Other Categories Grid */}
              <div
                className="row g-2 overflow-y-auto"
                style={{ maxHeight: '120px' }}
              >
                {otherCategories.map(cat => (
                  <div key={cat.id} className="col-4 col-sm-3">
                    <div
                      className={`category-chip-btn py-1 px-2 ${
                        selectedCategoryId === cat.id ? 'selected' : ''
                      }`}
                      onClick={() => setSelectedCategoryId(cat.id)}
                    >
                      <span className="fs-6 me-1">{cat.icon}</span>
                      <span className="fs-8">{cat.name}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 3. Payment Mode Pills */}
            <div className="mb-3">
              <label className="text-dim fs-8 fw-bold text-uppercase mb-2 d-block">
                Payment Mode
              </label>
              <div className="d-flex flex-wrap gap-2">
                {paymentMethods.map(pm => (
                  <button
                    key={pm.id}
                    type="button"
                    className={`btn btn-sm ${
                      selectedPaymentMethodId === pm.id
                        ? 'btn-emerald text-white fw-bold'
                        : 'btn-outline-secondary text-light'
                    }`}
                    style={
                      selectedPaymentMethodId === pm.id
                        ? { background: '#10b981', borderColor: '#10b981' }
                        : { borderColor: 'rgba(255,255,255,0.1)' }
                    }
                    onClick={() => setSelectedPaymentMethodId(pm.id)}
                  >
                    {pm.name === 'Credit Card' && <CreditCard size={14} className="me-1" />}
                    {pm.name}
                  </button>
                ))}
              </div>
              {isCreditCard && (
                <div className="text-warning fs-8 mt-2">
                  ℹ️ Credit Card Spend: Tracked as daily expense. Bill repayment will clear debt without double counting.
                </div>
              )}
            </div>

            {/* 4. Date Toggle & Optional Description */}
            <div className="row g-2 mb-3">
              <div className="col-12 col-md-5">
                <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                  Expense Date
                </label>
                <div className="d-flex gap-1">
                  <button
                    type="button"
                    className={`btn btn-sm flex-grow-1 ${
                      expenseDate === new Date().toISOString().split('T')[0]
                        ? 'btn-primary'
                        : 'btn-outline-secondary text-light'
                    }`}
                    onClick={() => handleDateToggle(true)}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm flex-grow-1 ${
                      expenseDate !== new Date().toISOString().split('T')[0]
                        ? 'btn-primary'
                        : 'btn-outline-secondary text-light'
                    }`}
                    onClick={() => handleDateToggle(false)}
                  >
                    Yesterday
                  </button>
                </div>
              </div>

              <div className="col-12 col-md-7">
                <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                  Description / Note (Optional)
                </label>
                <input
                  type="text"
                  className="form-control form-control-sm form-control-custom"
                  placeholder="e.g. Swiggy order, grocery list"
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                />
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              className="btn btn-success btn-lg w-100 fw-bold d-flex align-items-center justify-content-center gap-2 py-3"
              style={{
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                border: 'none',
                borderRadius: '14px',
                boxShadow: '0 8px 20px rgba(16, 185, 129, 0.35)'
              }}
              disabled={isSubmitting}
            >
              <Check size={20} />
              {isSubmitting ? 'Logging Expense...' : `Log Expense ${amount ? formatINR(amount) : ''}`}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
