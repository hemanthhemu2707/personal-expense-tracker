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
  Settings2,
  Building2,
  Wallet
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

  const addPrincipalDelta = (delta: number) => {
    const cur = parseFloat(originalPrincipal) || 0;
    const next = cur + delta;
    setOriginalPrincipal(next.toString());
    if (!currentOutstanding || parseFloat(currentOutstanding) === cur) {
      setCurrentOutstanding(next.toString());
    }
  };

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
      <div
        className="ios-modal-sheet d-flex flex-column"
        onClick={e => e.stopPropagation()}
        style={{
          maxWidth: '560px',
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
                width: '38px',
                height: '38px',
                background: direction === 'BORROWED'
                  ? 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)'
                  : 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
              }}
            >
              <Plus size={20} />
            </div>
            <div>
              <h5 className="text-white fw-bold mb-0 fs-6">
                {direction === 'BORROWED' ? 'Add Debt / Loan' : 'Record Money Lent'}
              </h5>
              <span className="text-dim fs-8">Track balances, repayments & live accounting</span>
            </div>
          </div>
          <button className="btn btn-sm btn-link text-dim p-1" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        {/* Direction Switch */}
        <div className="ios-segmented-control mb-2.5 flex-shrink-0">
          <button
            type="button"
            className={`ios-segment-btn text-nowrap ${direction === 'BORROWED' ? 'active' : ''}`}
            onClick={() => setDirection('BORROWED')}
          >
            <CreditCard size={14} className="flex-shrink-0 me-1" />
            <span>Debt I Owe</span>
            <span className="d-none d-sm-inline ms-1 opacity-75">(Borrowing)</span>
          </button>
          <button
            type="button"
            className={`ios-segment-btn text-nowrap ${direction === 'LENT' ? 'active' : ''}`}
            onClick={() => setDirection('LENT')}
          >
            <HandCoins size={14} className="flex-shrink-0 me-1" />
            <span>Money Lent</span>
            <span className="d-none d-sm-inline ms-1 opacity-75">(Given)</span>
          </button>
        </div>

        {errorMsg && (
          <div className="p-2 mb-2 rounded-3 bg-danger bg-opacity-20 border border-danger border-opacity-30 d-flex align-items-center gap-2 text-danger fs-8 flex-shrink-0">
            <AlertCircle size={15} />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="d-flex flex-column flex-grow-1 overflow-hidden" style={{ minHeight: 0 }}>
          <div className="overflow-y-auto pe-1 flex-grow-1 d-flex flex-column gap-2" style={{ minHeight: 0, paddingBottom: '16px' }}>
            
            {/* 1. Facility Name or Borrower Name */}
            {direction === 'BORROWED' ? (
              <div className="ios-section-card">
                <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                  Loan / Debt Facility Name *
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
              <div className="ios-section-card">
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
                      placeholder="e.g. Emergency assistance"
                      value={loanName}
                      onChange={e => setLoanName(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 2. Loan Category (Only for Borrowed) */}
            {direction === 'BORROWED' && (
              <div className="ios-section-card">
                <div className="d-flex align-items-center justify-content-between mb-1.5">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-0">Loan Category</label>
                  {onOpenCategoryManager && (
                    <button
                      type="button"
                      className="btn btn-sm btn-link text-info p-0 fs-9 d-flex align-items-center gap-1 text-decoration-none"
                      onClick={onOpenCategoryManager}
                    >
                      <Settings2 size={12} /> Manage
                    </button>
                  )}
                </div>
                <div className="d-flex gap-1.5 flex-wrap">
                  {(loanCategories && loanCategories.length > 0
                    ? loanCategories.filter(lc => lc.direction !== 'LENT')
                    : [
                        { id: 1, name: 'Bank Loan', icon: '🏦' },
                        { id: 2, name: 'Credit Card', icon: '💳' },
                        { id: 3, name: 'Gold Loan', icon: '💰' },
                        { id: 4, name: 'Friend/Family', icon: '🤝' },
                        { id: 5, name: 'Personal Loan', icon: '💼' },
                        { id: 6, name: 'Vehicle Loan', icon: '🚗' },
                        { id: 7, name: 'Home Loan', icon: '🏠' }
                      ]
                  ).map(item => (
                    <button
                      key={item.id}
                      type="button"
                      className={`btn btn-sm rounded-3 px-2.5 py-1 fs-8 fw-semibold d-flex align-items-center gap-1 text-nowrap flex-shrink-0 ${
                        loanType === item.name
                          ? 'btn-danger text-white'
                          : 'btn-outline-secondary text-dim text-hover-white border-opacity-25'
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

            {/* 3. Amounts: Principal & Outstanding */}
            <div className="ios-section-card">
              <div className="row g-2">
                <div className="col-12 col-sm-6">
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

                <div className="col-12 col-sm-6">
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

              {/* Quick increment chips */}
              <div className="d-flex align-items-center gap-1.5 mt-2 pt-1 border-top border-white border-opacity-10 overflow-x-auto no-scrollbar">
                <span className="text-dim fs-9 flex-shrink-0">Quick Add:</span>
                <button type="button" className="ios-chip py-0.5 px-2 fs-9 flex-shrink-0" onClick={() => addPrincipalDelta(10000)}>
                  +₹10,000
                </button>
                <button type="button" className="ios-chip py-0.5 px-2 fs-9 flex-shrink-0" onClick={() => addPrincipalDelta(50000)}>
                  +₹50,000
                </button>
                <button type="button" className="ios-chip py-0.5 px-2 fs-9 flex-shrink-0" onClick={() => addPrincipalDelta(100000)}>
                  +₹1,00,000
                </button>
              </div>
            </div>

            {/* 4. Commitments & Interest Rates */}
            <div className="ios-section-card">
              <div className="row g-2">
                <div className="col-12 col-sm-6">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                    {direction === 'BORROWED' ? 'Monthly EMI Commitment (₹)' : 'Monthly Expected Return (₹)'}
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

                <div className="col-12 col-sm-6">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                    Interest Rate (% p.a.)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    pattern="[0-9]*\.?[0-9]*"
                    className="ios-input mono-font fs-7"
                    placeholder="e.g. 11.5 (0 for 0% interest)"
                    value={interestRateAnnual}
                    onChange={e => {
                      const val = e.target.value;
                      if (val === '' || /^\d*\.?\d*$/.test(val)) setInterestRateAnnual(val);
                    }}
                  />
                </div>

                {direction === 'BORROWED' && (
                  <div className="col-12 mt-1.5">
                    <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                      Auto-Debit / EMI Day of Month
                    </label>
                    <div className="d-flex gap-1 overflow-x-auto pb-1 no-scrollbar">
                      {[1, 5, 7, 10, 15, 20, 25].map(day => (
                        <button
                          key={day}
                          type="button"
                          className={`btn btn-sm rounded-3 px-2.5 py-1 fs-8 fw-bold flex-shrink-0 ${
                            emiDayOfMonth === day
                              ? 'btn-warning text-dark'
                              : 'btn-outline-secondary text-dim border-opacity-25'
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

            {/* 5. Dates */}
            <div className="ios-section-card">
              <div className="row g-2">
                <div className="col-12 col-sm-6">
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

                <div className="col-12 col-sm-6">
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

            {/* 6. Account Selection for Money Lent (Paid Out Via) */}
            {direction === 'LENT' && (
              <div className="ios-section-card">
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
                    {bankAccounts && bankAccounts.length > 0 ? (
                      <div className="d-flex flex-column gap-1.5 mb-1.5">
                        {bankAccounts.map(acc => {
                          const isSelected = selectedBankId === acc.id;
                          const numP = parseFloat(originalPrincipal) || 0;
                          const balAfter = Math.round((Number(acc.currentBalance) - numP) * 100) / 100;
                          const isCash = acc.accountType?.toLowerCase().includes('cash') || acc.bankName.toLowerCase().includes('cash');

                          return (
                            <div
                              key={acc.id}
                              className={`p-2 rounded-3 d-flex align-items-center justify-content-between cursor-pointer border ${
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
                                {isCash ? <Wallet size={14} className="text-warning" /> : <Building2 size={14} className="text-info" />}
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
                    ) : (
                      <div className="p-2.5 rounded-3 text-center border border-white border-opacity-10 text-dim fs-8 mb-2" style={{ background: 'rgba(255, 255, 255, 0.02)' }}>
                        No bank or cash accounts linked yet. Add an account from Liquid Accounts to enable automated balance deduction.
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Sticky Pinned Bottom Action Footer (Always Visible on Mobile) */}
          <div className="pt-2 border-top border-white border-opacity-10 mt-auto flex-shrink-0 pb-safe">
            <div className="d-flex gap-2">
              <button
                type="button"
                className="btn btn-outline-secondary flex-1 py-2.5 rounded-4 fs-7 text-nowrap"
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-success flex-2 py-2.5 rounded-4 fw-bold fs-7 d-flex align-items-center justify-content-center gap-2 text-nowrap"
                style={{
                  background: direction === 'BORROWED'
                    ? 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)'
                    : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  border: 'none',
                  boxShadow: direction === 'BORROWED'
                    ? '0 6px 20px rgba(239, 68, 68, 0.4)'
                    : '0 6px 20px rgba(16, 185, 129, 0.4)'
                }}
                disabled={isSubmitting}
              >
                <Check size={17} className="flex-shrink-0" />
                <span className="text-nowrap">
                  {isSubmitting
                    ? 'Saving...'
                    : direction === 'BORROWED'
                    ? 'Add Debt Facility'
                    : 'Record Money Lent'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
