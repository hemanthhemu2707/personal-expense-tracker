import React, { useState } from 'react';
import { Loan, LoanType, LoanCategory, BankAccount, formatINR } from '@expense-tracker/shared';
import { api } from '../../services/api';
import {
  X,
  Plus,
  Landmark,
  CreditCard,
  Coins,
  HandCoins,
  Calendar,
  Check,
  AlertCircle,
  HelpCircle,
  Settings2
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onRefresh: () => void;
  initialDirection?: 'BORROWED' | 'LENT';
  bankAccounts?: BankAccount[];
  loanCategories?: LoanCategory[];
  onOpenCategoryManager?: () => void;
}

export const AddLoanModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onRefresh,
  initialDirection = 'BORROWED',
  bankAccounts = [],
  loanCategories = [],
  onOpenCategoryManager
}) => {
  const [direction, setDirection] = useState<'BORROWED' | 'LENT'>(initialDirection);
  const [loanName, setLoanName] = useState('');
  const [borrowerName, setBorrowerName] = useState('');
  const [loanType, setLoanType] = useState<LoanType>('Bank Loan');
  const [originalPrincipal, setOriginalPrincipal] = useState('');
  const [currentOutstanding, setCurrentOutstanding] = useState('');
  const [monthlyEMI, setMonthlyEMI] = useState('');
  const [interestRateAnnual, setInterestRateAnnual] = useState('');
  const [tenureMonths, setTenureMonths] = useState('36');
  const [emiDayOfMonth, setEmiDayOfMonth] = useState<number>(5);
  const [startDate, setStartDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState('');
  const [selectedBankId, setSelectedBankId] = useState<number | undefined>(() => {
    return bankAccounts.find(b => b.isPrimarySalary)?.id || bankAccounts[0]?.id;
  });
  const [deductFromAccount, setDeductFromAccount] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const principal = parseFloat(originalPrincipal);
    if (isNaN(principal) || principal <= 0) {
      setErrorMsg('Please enter a valid principal amount greater than 0');
      return;
    }

    const outstanding = currentOutstanding ? parseFloat(currentOutstanding) : principal;
    if (isNaN(outstanding) || outstanding < 0) {
      setErrorMsg('Please enter a valid current balance');
      return;
    }

    const emi = parseFloat(monthlyEMI) || 0;
    const rate = parseFloat(interestRateAnnual) || 0;
    const tenure = parseInt(tenureMonths, 10) || 12;

    const finalName = direction === 'LENT'
      ? (loanName.trim() || `Lent to ${borrowerName.trim()}`)
      : loanName.trim();

    if (!finalName) {
      setErrorMsg(direction === 'LENT' ? 'Please specify borrower name' : 'Please specify loan / facility name');
      return;
    }

    setIsSubmitting(true);
    try {
      await api.createLoan({
        loanName: finalName,
        borrowerName: direction === 'LENT' ? borrowerName.trim() : undefined,
        loanType: direction === 'LENT' ? 'Personal Lending (Given)' : loanType,
        direction,
        originalPrincipal: principal,
        currentOutstanding: outstanding,
        monthlyEMI: emi,
        interestRateAnnual: rate,
        tenureMonths: tenure,
        startDate,
        dueDate: dueDate || undefined,
        emiDayOfMonth,
        isEmiActive: emi > 0,
        bankAccountId: selectedBankId,
        deductFromAccount: direction === 'LENT' ? deductFromAccount : false
      });

      try {
        confetti({ particleCount: 35, spread: 60, origin: { y: 0.6 } });
      } catch (e) {}

      onRefresh();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create loan entry');
    } finally {
      setIsSubmitting(false);
    }
  };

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
                width: '40px',
                height: '40px',
                background: direction === 'BORROWED'
                  ? 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)'
                  : 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
              }}
            >
              <Plus size={22} />
            </div>
            <div>
              <h5 className="text-white fw-bold mb-0">
                {direction === 'BORROWED' ? 'Add Debt / Loan' : 'Record Money Lent'}
              </h5>
              <span className="text-dim fs-8">Track balances, repayments & progress</span>
            </div>
          </div>
          <button className="btn btn-sm btn-link text-dim p-0" onClick={onClose}>
            <X size={22} />
          </button>
        </div>

        {/* Direction Switch */}
        <div className="ios-segmented-control mb-3">
          <button
            type="button"
            className={`ios-segment-btn ${direction === 'BORROWED' ? 'active' : ''}`}
            onClick={() => setDirection('BORROWED')}
          >
            <CreditCard size={15} className="me-1" />
            Debt I Owe (Borrowing)
          </button>
          <button
            type="button"
            className={`ios-segment-btn ${direction === 'LENT' ? 'active' : ''}`}
            onClick={() => setDirection('LENT')}
          >
            <HandCoins size={15} className="me-1" />
            Money Lent to Others
          </button>
        </div>

        {errorMsg && (
          <div className="p-2 mb-3 rounded-3 bg-danger bg-opacity-20 border border-danger border-opacity-30 d-flex align-items-center gap-2 text-danger fs-8">
            <AlertCircle size={15} />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
          {/* Facility Name / Borrower Name */}
          {direction === 'BORROWED' ? (
            <div className="glass-card p-3">
              <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                Loan or Debt Facility Name *
              </label>
              <input
                type="text"
                className="ios-input fs-7"
                placeholder="e.g. HDFC Personal Loan, SBI Car Loan, ICICI Card"
                value={loanName}
                onChange={e => setLoanName(e.target.value)}
                required
              />
            </div>
          ) : (
            <div className="glass-card p-3">
              <div className="row g-2">
                <div className="col-12 col-sm-6">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                    Borrower / Contact Name *
                  </label>
                  <input
                    type="text"
                    className="ios-input fs-7"
                    placeholder="e.g. Siddu, Ramesh, Cousin"
                    value={borrowerName}
                    onChange={e => setBorrowerName(e.target.value)}
                    required
                  />
                </div>
                <div className="col-12 col-sm-6">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                    Purpose / Notes (Optional)
                  </label>
                  <input
                    type="text"
                    className="ios-input fs-7"
                    placeholder="e.g. Medical emergency assistance"
                    value={loanName}
                    onChange={e => setLoanName(e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Loan Category / Facility Type (only for Borrowed) */}
          {direction === 'BORROWED' && (
            <div className="glass-card p-3">
              <div className="d-flex align-items-center justify-content-between mb-2">
                <label className="text-dim fs-8 fw-bold text-uppercase mb-0">Loan Category</label>
                {onOpenCategoryManager && (
                  <button
                    type="button"
                    className="btn btn-sm btn-link text-info p-0 fs-9 d-flex align-items-center gap-1 text-decoration-none"
                    onClick={onOpenCategoryManager}
                  >
                    <Settings2 size={12} /> Maintain Categories
                  </button>
                )}
              </div>
              <div className="d-flex gap-2 flex-wrap">
                {(loanCategories && loanCategories.length > 0
                  ? loanCategories.filter(lc => lc.direction !== 'LENT')
                  : [
                      { id: 1, name: 'Bank Loan', icon: '🏦' },
                      { id: 2, name: 'Credit Card', icon: '💳' },
                      { id: 3, name: 'Gold Loan', icon: '💰' },
                      { id: 4, name: 'Friend/Family', icon: '🤝' },
                      { id: 5, name: 'Personal Loan', icon: '💼' },
                      { id: 6, name: 'Vehicle Loan', icon: '🚗' },
                      { id: 7, name: 'Home Loan', icon: '🏠' },
                      { id: 8, name: 'Education Loan', icon: '🎓' }
                    ]
                ).map(item => (
                  <button
                    key={item.id}
                    type="button"
                    className={`btn btn-sm rounded-4 px-3 py-2 fs-8 fw-semibold d-flex align-items-center gap-1 ${
                      loanType === item.name
                        ? 'btn-danger text-white'
                        : 'btn-outline-secondary text-dim text-hover-white'
                    }`}
                    onClick={() => {
                      setLoanType(item.name as LoanType);
                      if (item.name.toLowerCase().includes('friend') || item.name.toLowerCase().includes('informal')) {
                        setInterestRateAnnual('0');
                      }
                    }}
                  >
                    <span>{item.icon}</span> <span>{item.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Amounts: Principal & Outstanding */}
          <div className="glass-card p-3">
            <div className="row g-2">
              <div className="col-6">
                <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                  Principal Amount (₹) *
                </label>
                <div className="ios-input-group d-flex align-items-center gap-1">
                  <span className="mono-font fw-bold text-emerald">₹</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    pattern="[0-9]*\.?[0-9]*"
                    className="ios-input mono-font fs-6 fw-bold"
                    placeholder="250000"
                    value={originalPrincipal}
                    onChange={e => {
                      const val = e.target.value;
                      if (val === '' || /^\d*\.?\d*$/.test(val)) {
                        setOriginalPrincipal(val);
                        if (!currentOutstanding) setCurrentOutstanding(val);
                      }
                    }}
                    required
                  />
                </div>
              </div>

              <div className="col-6">
                <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                  Current Balance (₹) *
                </label>
                <div className="ios-input-group d-flex align-items-center gap-1">
                  <span className="mono-font fw-bold text-danger">₹</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    pattern="[0-9]*\.?[0-9]*"
                    className="ios-input mono-font fs-6 fw-bold text-danger"
                    placeholder="250000"
                    value={currentOutstanding}
                    onChange={e => {
                      const val = e.target.value;
                      if (val === '' || /^\d*\.?\d*$/.test(val)) setCurrentOutstanding(val);
                    }}
                    required
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Commitments & Rates */}
          <div className="glass-card p-3">
            <div className="row g-2">
              <div className="col-6">
                <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                  Monthly Commitment / EMI (₹)
                </label>
                <div className="ios-input-group d-flex align-items-center gap-1">
                  <span className="mono-font fw-bold text-warning">₹</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    pattern="[0-9]*\.?[0-9]*"
                    className="ios-input mono-font fs-7 fw-bold"
                    placeholder="5000"
                    value={monthlyEMI}
                    onChange={e => {
                      const val = e.target.value;
                      if (val === '' || /^\d*\.?\d*$/.test(val)) setMonthlyEMI(val);
                    }}
                  />
                </div>
              </div>

              <div className="col-6">
                <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                  Interest Rate (% p.a.)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  pattern="[0-9]*\.?[0-9]*"
                  className="ios-input mono-font fs-7"
                  placeholder="e.g. 11.5"
                  value={interestRateAnnual}
                  onChange={e => {
                    const val = e.target.value;
                    if (val === '' || /^\d*\.?\d*$/.test(val)) setInterestRateAnnual(val);
                  }}
                />
              </div>

              {direction === 'BORROWED' && (
                <div className="col-12 mt-2">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                    Auto-Debit / EMI Day of Month
                  </label>
                  <div className="d-flex gap-1 overflow-auto pb-1 no-scrollbar">
                    {[1, 5, 7, 10, 15, 20, 25].map(day => (
                      <button
                        key={day}
                        type="button"
                        className={`btn btn-sm rounded-4 px-3 py-1 fs-8 fw-bold ${
                          emiDayOfMonth === day
                            ? 'btn-warning text-dark'
                            : 'btn-outline-secondary text-dim'
                        }`}
                        onClick={() => setEmiDayOfMonth(day)}
                      >
                        {day}th
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Dates */}
          <div className="glass-card p-3">
            <div className="row g-2">
              <div className="col-6">
                <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-flex align-items-center gap-1">
                  <Calendar size={13} className="text-emerald" /> Start Date
                </label>
                <input
                  type="date"
                  className="ios-input fs-7 mono-font"
                  value={startDate}
                  onChange={e => setStartDate(e.target.value)}
                />
              </div>

              <div className="col-6">
                <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-flex align-items-center gap-1">
                  <Calendar size={13} className="text-info" />
                  {direction === 'LENT' ? 'Promised Due Date' : 'Target Maturity'}
                </label>
                <input
                  type="date"
                  className="ios-input fs-7 mono-font"
                  value={dueDate}
                  onChange={e => setDueDate(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Account Selection for Money Lent (Paid Out Via) */}
          {direction === 'LENT' && (
            <div className="glass-card p-3">
              <div className="d-flex align-items-center justify-content-between mb-2">
                <label className="text-dim fs-8 fw-bold text-uppercase mb-0">
                  Funded From Account (Paid Out Via)
                </label>
                <div className="form-check form-switch mb-0">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="deductSwitch"
                    checked={deductFromAccount}
                    onChange={e => setDeductFromAccount(e.target.checked)}
                  />
                  <label className="form-check-label fs-9 text-dim" htmlFor="deductSwitch">
                    Deduct Balance Now
                  </label>
                </div>
              </div>

              {deductFromAccount && (
                <>
                  <div className="d-flex flex-column gap-1.5 mb-2">
                    {(bankAccounts && bankAccounts.length > 0
                      ? bankAccounts
                      : [
                          { id: 2, bankName: 'HDFC Bank', currentBalance: 4841.58, accountType: 'Salary Account' },
                          { id: 1, bankName: 'Canara Bank', currentBalance: 865.95, accountType: 'Savings Account' },
                          { id: 3, bankName: 'Cash in Hand', currentBalance: 0, accountType: 'Cash Wallet' }
                        ]
                    ).map(acc => {
                      const isSelected = selectedBankId === acc.id;
                      const numP = parseFloat(originalPrincipal) || 0;
                      const balAfter = Math.round((Number(acc.currentBalance) - numP) * 100) / 100;
                      return (
                        <div
                          key={acc.id}
                          className={`p-2.5 rounded-3 d-flex align-items-center justify-content-between cursor-pointer border ${
                            isSelected
                              ? 'border-emerald bg-emerald bg-opacity-10 text-white'
                              : 'border-white border-opacity-10 text-dim text-hover-white'
                          }`}
                          style={{
                            background: isSelected ? 'rgba(16, 185, 129, 0.12)' : 'rgba(255, 255, 255, 0.03)',
                            cursor: 'pointer'
                          }}
                          onClick={() => setSelectedBankId(acc.id)}
                        >
                          <div className="d-flex align-items-center gap-2">
                            <div
                              className="rounded-circle d-flex align-items-center justify-content-center"
                              style={{
                                width: '18px',
                                height: '18px',
                                border: isSelected ? '5px solid #10b981' : '2px solid rgba(255,255,255,0.3)',
                                background: isSelected ? '#fff' : 'transparent'
                              }}
                            />
                            <div>
                              <div className="fw-semibold fs-8 text-white">{acc.bankName}</div>
                              <div className="fs-9 text-dim">{acc.accountType || 'Bank Account'}</div>
                            </div>
                          </div>
                          <div className="text-end">
                            <div className="mono-font fw-bold fs-8 text-white">
                              {formatINR(acc.currentBalance)}
                            </div>
                            {isSelected && numP > 0 && (
                              <div className={`fs-9 mono-font ${balAfter < 0 ? 'text-danger fw-bold' : 'text-emerald'}`}>
                                Rem: {formatINR(balAfter)}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {parseFloat(originalPrincipal) > 0 && (
                    <div
                      className="p-2.5 rounded-3"
                      style={{ background: 'rgba(16, 185, 129, 0.06)', border: '1px solid rgba(16, 185, 129, 0.15)' }}
                    >
                      <div className="d-flex align-items-center justify-content-between fs-8">
                        <span className="text-dim">Recovery Balance Expected:</span>
                        <span className="mono-font fw-bold text-white">
                          {formatINR(parseFloat(currentOutstanding) || parseFloat(originalPrincipal) || 0)}
                        </span>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Submit Buttons */}
          <div className="d-flex gap-2 mt-1">
            <button
              type="button"
              className="btn btn-outline-secondary flex-1 py-2 rounded-4 fs-7"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-success flex-2 py-2 rounded-4 fw-bold fs-7 d-flex align-items-center justify-content-center gap-2"
              style={{
                background: direction === 'BORROWED'
                  ? 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)'
                  : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                border: 'none'
              }}
              disabled={isSubmitting}
            >
              <Check size={16} />
              {isSubmitting ? 'Saving...' : (direction === 'BORROWED' ? 'Add Debt Facility' : 'Record Money Lent')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
