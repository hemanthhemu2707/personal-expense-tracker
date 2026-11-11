import React, { useState } from 'react';
import {
  Loan,
  formatINR,
  formatDateIndian,
  LoanRepayment,
  AmortizationCalculationResult,
  LoanType,
  LoanCategory,
  BankAccount
} from '@expense-tracker/shared';
import {
  Landmark,
  CreditCard,
  Coins,
  HandCoins,
  Calendar,
  CheckCircle2,
  DollarSign,
  TrendingDown,
  Layers,
  Sparkles,
  Info,
  Clock,
  Plus,
  Sliders,
  AlertTriangle,
  Receipt
} from 'lucide-react';
import { api } from '../../services/api';
import { EmiCommitmentsModal } from './EmiCommitmentsModal';
import { ReceivedAcknowledgementModal } from './ReceivedAcknowledgementModal';
import { AddLoanModal } from './AddLoanModal';

interface Props {
  loans: Loan[];
  bankAccounts?: BankAccount[];
  loanCategories?: LoanCategory[];
  onOpenCategoryManager?: () => void;
  onRefresh: () => void;
}

const getOrdinalSuffix = (day: number) => {
  if (day >= 11 && day <= 13) return `${day}th`;
  switch (day % 10) {
    case 1: return `${day}st`;
    case 2: return `${day}nd`;
    case 3: return `${day}rd`;
    default: return `${day}th`;
  }
};

export const LoanListView: React.FC<Props> = ({
  loans,
  bankAccounts,
  loanCategories,
  onOpenCategoryManager,
  onRefresh
}) => {
  const [directionTab, setDirectionTab] = useState<'BORROWED' | 'LENT'>('BORROWED');
  const [selectedLoan, setSelectedLoan] = useState<Loan | null>(null);
  const [activeModal, setActiveModal] = useState<'repay' | 'adjust' | 'schedule' | 'create' | null>(null);

  // New Modals
  const [isEmiConfigOpen, setIsEmiConfigOpen] = useState(false);
  const [acknowledgingLoan, setAcknowledgingLoan] = useState<Loan | null>(null);
  const [isAddLoanOpen, setIsAddLoanOpen] = useState(false);

  // Modal form states
  const [repayAmount, setRepayAmount] = useState('');
  const [repaymentType, setRepaymentType] = useState('Monthly EMI');
  const [repayDate, setRepayDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [repayBankId, setRepayBankId] = useState<number | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Amortization modal state
  const [amortizationResult, setAmortizationResult] = useState<AmortizationCalculationResult | null>(null);
  const [repaymentsHistory, setRepaymentsHistory] = useState<LoanRepayment[]>([]);

  // Adjust modal states
  const [adjustBalance, setAdjustBalance] = useState('');
  const [adjustEmi, setAdjustEmi] = useState('');
  const [adjustRate, setAdjustRate] = useState('');

  // Partition loans
  const borrowedLoans = loans.filter(l => l.direction !== 'LENT');
  const lentLoans = loans.filter(l => l.direction === 'LENT');

  // Borrowed summary calculations
  const totalDebt = borrowedLoans.reduce((sum, l) => sum + Number(l.currentOutstanding || 0), 0);
  const totalMonthlyCommitment = borrowedLoans.filter(l => l.isEmiActive !== false).reduce((sum, l) => sum + Number(l.monthlyEMI || 0), 0);
  const totalPrincipal = borrowedLoans.reduce((sum, l) => sum + Number(l.originalPrincipal || 0), 0);
  const overallRepaid = Math.max(0, totalPrincipal - totalDebt);
  const overallRepaidPct = totalPrincipal > 0 ? Math.round((overallRepaid / totalPrincipal) * 100) : 0;

  // Lent summary calculations
  const totalLentOutstanding = lentLoans.reduce((sum, l) => sum + Number(l.currentOutstanding || 0), 0);
  const totalLentPrincipal = lentLoans.reduce((sum, l) => sum + Number(l.originalPrincipal || 0), 0);
  const totalLentRecovered = Math.max(0, totalLentPrincipal - totalLentOutstanding);

  // Group borrowed loans by category
  const bankLoans = borrowedLoans.filter(l => l.loanType === 'Bank Loan');
  const cardLoans = borrowedLoans.filter(l => l.loanType === 'Credit Card');
  const goldLoans = borrowedLoans.filter(l => l.loanType === 'Gold Loan');
  const informalLoans = borrowedLoans.filter(l => l.loanType === 'Informal Borrowing');

  const openRepayModal = (loan: Loan, type: 'Monthly EMI' | 'Prepayment' = 'Monthly EMI') => {
    setSelectedLoan(loan);
    setRepayAmount(type === 'Monthly EMI' ? loan.monthlyEMI.toString() : '');
    setRepaymentType(type);
    setRepayDate(new Date().toISOString().split('T')[0]);
    const defBank = bankAccounts?.find(b => b.isPrimarySalary) || bankAccounts?.[0];
    if (defBank) setRepayBankId(defBank.id);
    setActiveModal('repay');
  };

  const openAdjustModal = (loan: Loan) => {
    setSelectedLoan(loan);
    setAdjustBalance(loan.currentOutstanding.toString());
    setAdjustEmi(loan.monthlyEMI.toString());
    setAdjustRate(loan.interestRateAnnual.toString());
    setActiveModal('adjust');
  };

  const openScheduleModal = async (loan: Loan) => {
    setSelectedLoan(loan);
    setActiveModal('schedule');
    try {
      const data = await api.getLoanById(loan.id);
      setAmortizationResult(data.amortization);
      setRepaymentsHistory(data.repayments);
    } catch (err) {
      console.error(err);
    }
  };

  const handleRepaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLoan) return;
    const amount = parseFloat(repayAmount);
    if (isNaN(amount) || amount <= 0) return;

    setIsSubmitting(true);
    try {
      await api.logRepayment(selectedLoan.id, {
        totalPaid: amount,
        paymentDate: repayDate,
        repaymentType,
        bankAccountId: repayBankId
      });
      setActiveModal(null);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Error logging payment');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLoan) return;
    const balance = parseFloat(adjustBalance);
    if (isNaN(balance) || balance < 0) return;

    setIsSubmitting(true);
    try {
      await api.adjustLoan(selectedLoan.id, {
        currentOutstanding: balance,
        monthlyEMI: parseFloat(adjustEmi) || 0,
        interestRateAnnual: parseFloat(adjustRate) || 0
      });
      setActiveModal(null);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Error adjusting loan');
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderLoanCard = (loan: Loan) => {
    const progress = loan.progressPercent || 0;
    const isGold = loan.loanType === 'Gold Loan';
    const isCard = loan.loanType === 'Credit Card';

    const getStageBadge = (pct: number) => {
      if (pct >= 100) return { label: '🏆 Fully Paid Off', color: 'badge-soft-success' };
      if (pct >= 75) return { label: '🚀 Final Stretch (>75%)', color: 'badge-soft-success' };
      if (pct >= 50) return { label: '⚡ Halfway Cleared', color: 'badge-soft-info' };
      if (pct >= 25) return { label: '📈 Progressing', color: 'badge-soft-warning' };
      return { label: '🛡️ Early Stage', color: 'badge-soft-danger' };
    };
    const stage = getStageBadge(progress);

    return (
      <div key={loan.id} className="col-12 col-md-6 col-xl-4">
        <div className="glass-card p-3 p-xl-4 h-100 d-flex flex-column justify-content-between">
          <div>
            <div className="d-flex justify-content-between align-items-start mb-2">
              <div>
                <div className="d-flex align-items-center gap-1 mb-1">
                  <span className="badge-soft badge-soft-info">{loan.loanType}</span>
                  <span className={`badge-soft ${stage.color} py-0 px-2`} style={{ fontSize: '9px' }}>
                    {stage.label}
                  </span>
                </div>
                <h6 className="fw-bold text-white mb-0 fs-6">{loan.loanName}</h6>
              </div>
              <span className="badge-soft badge-soft-danger mono-font">
                {loan.interestRateAnnual > 0 ? `${loan.interestRateAnnual}% APR` : '0% Interest'}
              </span>
            </div>

            {/* Balances */}
            <div className="my-3">
              <div className="d-flex justify-content-between text-dim fs-8 mb-1">
                <span>Outstanding Balance</span>
                <span>Original Principal: {formatINR(loan.originalPrincipal)}</span>
              </div>
              <div className="fs-3 fw-bold mono-font text-danger">
                {formatINR(loan.currentOutstanding)}
              </div>
            </div>

            {/* Progress Bar & Stage */}
            <div className="mb-3">
              <div className="d-flex justify-content-between align-items-center fs-8 text-dim mb-1">
                <span>Repaid: <strong className="text-white mono-font">{formatINR(loan.totalPaidSoFar || 0)}</strong></span>
                <span className="mono-font fw-bold text-white">{progress}% Complete</span>
              </div>
              <div className="progress-modern">
                <div
                  className={`progress-bar-modern ${progress >= 75 ? 'bg-success' : progress >= 40 ? 'bg-info' : 'bg-warning'}`}
                  style={{ width: `${Math.min(100, Math.max(progress, 3))}%`, height: '100%' }}
                />
              </div>
            </div>

            {/* Commitments & Terms */}
            <div className="p-2 rounded-3 bg-dark bg-opacity-40 border border-white border-opacity-5 mb-3 fs-8">
              <div className="d-flex justify-content-between mb-1">
                <span className="text-dim">Monthly Commitment:</span>
                <span className="mono-font fw-bold text-white">
                  {formatINR(loan.monthlyEMI)} {isGold ? '/mo interest' : ''}
                </span>
              </div>
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="text-dim">Auto-Debit Day:</span>
                <span className="badge-soft badge-soft-info fs-8 fw-bold">
                  📅 {getOrdinalSuffix(loan.emiDayOfMonth || 5)} of month
                </span>
              </div>
              {loan.maturityDate && (
                <div className="d-flex justify-content-between">
                  <span className="text-dim">Target Maturity:</span>
                  <span className="mono-font text-light">{loan.maturityDate}</span>
                </div>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="d-flex gap-2 pt-2 border-top border-white border-opacity-5">
            <button
              className="btn btn-sm btn-success flex-grow-1 fw-bold"
              style={{ background: '#10b981', borderColor: '#10b981' }}
              onClick={() => openRepayModal(loan, 'Monthly EMI')}
            >
              Pay EMI
            </button>
            <button
              className="btn btn-sm btn-outline-light flex-grow-1"
              onClick={() => openRepayModal(loan, 'Prepayment')}
            >
              Prepay
            </button>
            <button
              className="btn btn-sm btn-outline-secondary"
              onClick={() => openScheduleModal(loan)}
              title="Amortization Schedule"
            >
              <Clock size={16} />
            </button>
            <button
              className="btn btn-sm btn-outline-secondary"
              onClick={() => openAdjustModal(loan)}
              title="Adjust Balance"
            >
              Adjust
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderLentCard = (loan: Loan) => {
    const isOverdue = loan.isOverdue;
    const daysUntilDue = loan.daysUntilDue;

    return (
      <div key={loan.id} className="col-12 col-md-6 col-xl-4">
        <div className="glass-card p-3 p-xl-4 h-100 d-flex flex-column justify-content-between border-emerald border-opacity-30">
          <div>
            <div className="d-flex justify-content-between align-items-start mb-2">
              <div>
                <span className="badge-soft badge-soft-success mb-1">🤝 Money Lent (Given)</span>
                <h6 className="fw-bold text-white mb-0 fs-6">{loan.loanName}</h6>
                <span className="text-dim fs-8">
                  Borrower: <strong className="text-white">{loan.borrowerName || 'Personal Contact'}</strong>
                </span>
              </div>
              <span className="badge-soft badge-soft-info mono-font fs-8">
                0% Interest
              </span>
            </div>

            {/* Balances */}
            <div className="my-3">
              <div className="d-flex justify-content-between text-dim fs-8 mb-1">
                <span>Pending Recovery</span>
                <span>Original Lent: {formatINR(loan.originalPrincipal)}</span>
              </div>
              <div className="fs-3 fw-bold mono-font text-warning">
                {formatINR(loan.currentOutstanding)}
              </div>
            </div>

            {/* Due Date Indicator Badge */}
            <div className="p-2 rounded-3 bg-white bg-opacity-5 border border-white border-opacity-10 mb-3 fs-8">
              <div className="d-flex justify-content-between align-items-center">
                <span className="text-dim">Promised Due Date:</span>
                <span className="mono-font fw-bold text-white">
                  {loan.dueDate ? formatDateIndian(loan.dueDate) : 'No due date set'}
                </span>
              </div>
              {loan.dueDate && (
                <div className="mt-1 d-flex justify-content-end">
                  {isOverdue ? (
                    <span className="badge-soft badge-soft-danger d-flex align-items-center gap-1 fs-8 fw-bold">
                      <AlertTriangle size={12} /> Overdue by {Math.abs(daysUntilDue || 0)} days
                    </span>
                  ) : daysUntilDue === 0 ? (
                    <span className="badge-soft badge-soft-warning fs-8 fw-bold">
                      ⚠️ Due Today!
                    </span>
                  ) : (
                    <span className="badge-soft badge-soft-success fs-8 fw-bold">
                      ✓ Due in {daysUntilDue} days
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="d-flex gap-2 pt-2 border-top border-white border-opacity-10">
            <button
              className="btn btn-sm btn-success flex-grow-1 fw-bold d-flex align-items-center justify-content-center gap-1 py-2"
              style={{ background: 'linear-gradient(135deg, #30d158 0%, #249d42 100%)', border: 'none' }}
              onClick={() => setAcknowledgingLoan(loan)}
            >
              <CheckCircle2 size={16} /> Acknowledge Payment
            </button>
            <button
              className="btn btn-sm btn-outline-secondary"
              onClick={() => openScheduleModal(loan)}
              title="Receipt History"
            >
              <Receipt size={16} />
            </button>
            <button
              className="btn btn-sm btn-outline-secondary"
              onClick={() => openAdjustModal(loan)}
              title="Adjust Balance"
            >
              Adjust
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div>
      {/* Top Bar with Segmented Control & + Add Debt / Loan Button */}
      <div className="d-flex flex-column flex-sm-row justify-content-between align-items-stretch align-items-sm-center gap-2 mb-4">
        {/* Segmented Switch for Debts I Owe vs Money Lent */}
        <div className="ios-segmented-control" style={{ maxWidth: '440px' }}>
          <button
            type="button"
            className={`ios-segment-btn ${directionTab === 'BORROWED' ? 'active' : ''}`}
            onClick={() => setDirectionTab('BORROWED')}
          >
            <CreditCard size={15} className="me-1" />
            Debts I Owe ({borrowedLoans.length})
          </button>
          <button
            type="button"
            className={`ios-segment-btn ${directionTab === 'LENT' ? 'active' : ''}`}
            onClick={() => setDirectionTab('LENT')}
          >
            <HandCoins size={15} className="me-1" />
            Money Lent ({lentLoans.length})
          </button>
        </div>

        {/* Prominent Action Button: Add Debt / Record Loan */}
        <button
          type="button"
          className="btn btn-sm fw-bold d-flex align-items-center justify-content-center gap-2 px-3 py-2 rounded-4 text-white"
          style={{
            background: directionTab === 'BORROWED'
              ? 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)'
              : 'linear-gradient(135deg, #30d158 0%, #249d42 100%)',
            border: 'none',
            boxShadow: directionTab === 'BORROWED'
              ? '0 4px 14px rgba(239, 68, 68, 0.4)'
              : '0 4px 14px rgba(48, 209, 88, 0.4)'
          }}
          onClick={() => setIsAddLoanOpen(true)}
        >
          <Plus size={16} />
          <span>{directionTab === 'BORROWED' ? '+ Add New Debt' : '+ Record Money Lent'}</span>
        </button>
      </div>

      {directionTab === 'BORROWED' ? (
        <>
          {/* Top Debt Summary Banner */}
          <div className="glass-card p-4 mb-4 border-danger border-opacity-25">
            <div className="row g-4 align-items-center">
              <div className="col-12 col-md-4">
                <span className="text-dim fs-7 text-uppercase fw-bold d-block mb-1">
                  Total Debt Outstanding
                </span>
                <div className="fs-1 fw-bold mono-font text-danger">
                  {formatINR(totalDebt)}
                </div>
                <span className="text-dim fs-8">Across {borrowedLoans.length} active borrowing facilities</span>
              </div>

              <div className="col-12 col-md-4 border-start-md border-white border-opacity-10">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <span className="text-dim fs-7 text-uppercase fw-bold">
                    Monthly Debt Burden (EMIs)
                  </span>
                  <button
                    className="btn btn-sm btn-link text-warning p-0 text-decoration-none fs-8 fw-bold d-flex align-items-center gap-1"
                    onClick={() => setIsEmiConfigOpen(true)}
                  >
                    <Sliders size={13} /> Configure EMIs
                  </button>
                </div>
                <div className="fs-2 fw-bold mono-font text-warning">
                  {formatINR(totalMonthlyCommitment)}
                </div>
                <span className="text-dim fs-8">
                  {((totalMonthlyCommitment / 98000) * 100).toFixed(1)}% of ₹98,000 monthly income
                </span>
              </div>

              <div className="col-12 col-md-4 border-start-md border-white border-opacity-10">
                <div className="d-flex justify-content-between mb-1">
                  <span className="text-dim fs-7 text-uppercase fw-bold">Overall Debt Freedom</span>
                  <span className="mono-font fw-bold text-success">{overallRepaidPct}%</span>
                </div>
                <div className="progress-modern mb-2">
                  <div
                    className="progress-bar-modern bg-success"
                    style={{ width: `${overallRepaidPct}%`, height: '100%' }}
                  />
                </div>
                <div className="text-dim fs-8">
                  Total Repaid: <span className="mono-font text-white">{formatINR(overallRepaid)}</span> of {formatINR(totalPrincipal)}
                </div>
              </div>
            </div>
          </div>

          {/* 1. Bank Loans */}
          {bankLoans.length > 0 && (
            <div className="mb-4">
              <div className="d-flex align-items-center gap-2 mb-3">
                <Landmark size={20} className="text-primary" />
                <h5 className="text-white fw-bold mb-0">Bank Loans (Amortized)</h5>
              </div>
              <div className="row g-3">{bankLoans.map(renderLoanCard)}</div>
            </div>
          )}

          {/* 2. Credit Cards */}
          {cardLoans.length > 0 && (
            <div className="mb-4">
              <div className="d-flex align-items-center gap-2 mb-3">
                <CreditCard size={20} className="text-purple" />
                <h5 className="text-white fw-bold mb-0">Credit Cards</h5>
              </div>
              <div className="row g-3">{cardLoans.map(renderLoanCard)}</div>
            </div>
          )}

          {/* 3. Gold Loan */}
          {goldLoans.length > 0 && (
            <div className="mb-4">
              <div className="d-flex align-items-center gap-2 mb-3">
                <Coins size={20} className="text-warning" />
                <h5 className="text-white fw-bold mb-0">Gold Loans (Interest Servicing)</h5>
              </div>
              <div className="row g-3">{goldLoans.map(renderLoanCard)}</div>
            </div>
          )}

          {/* 4. Informal & Personal Borrowings */}
          {informalLoans.length > 0 && (
            <div className="mb-4">
              <div className="d-flex align-items-center gap-2 mb-3">
                <HandCoins size={20} className="text-emerald" />
                <h5 className="text-white fw-bold mb-0">Personal Borrowings (0% Interest)</h5>
              </div>
              <div className="row g-3">{informalLoans.map(renderLoanCard)}</div>
            </div>
          )}
        </>
      ) : (
        /* MONEY LENT / GIVEN VIEW */
        <>
          {/* Top Lent Summary Banner */}
          <div className="glass-card p-4 mb-4 border-emerald border-opacity-30">
            <div className="row g-4 align-items-center">
              <div className="col-12 col-md-4">
                <span className="text-dim fs-7 text-uppercase fw-bold d-block mb-1">
                  Total Pending Recovery
                </span>
                <div className="fs-1 fw-bold mono-font text-warning">
                  {formatINR(totalLentOutstanding)}
                </div>
                <span className="text-dim fs-8">Given across {lentLoans.length} person(s)</span>
              </div>

              <div className="col-12 col-md-4 border-start-md border-white border-opacity-10">
                <span className="text-dim fs-7 text-uppercase fw-bold d-block mb-1">
                  Total Recovered So Far
                </span>
                <div className="fs-2 fw-bold mono-font text-emerald">
                  {formatINR(totalLentRecovered)}
                </div>
                <span className="text-dim fs-8">
                  Verified with Official Acknowledgements
                </span>
              </div>

              <div className="col-12 col-md-4 border-start-md border-white border-opacity-10">
                <span className="text-dim fs-7 text-uppercase fw-bold d-block mb-1">
                  Total Lent Principal
                </span>
                <div className="fs-2 fw-bold mono-font text-white">
                  {formatINR(totalLentPrincipal)}
                </div>
                <span className="text-dim fs-8">
                  {lentLoans.filter(l => l.isOverdue).length > 0 ? (
                    <span className="text-danger fw-bold">⚠️ Has Overdue Loans</span>
                  ) : (
                    <span className="text-success fw-bold">✓ All within promised due dates</span>
                  )}
                </span>
              </div>
            </div>
          </div>

          {lentLoans.length > 0 ? (
            <div className="row g-3 mb-4">
              {lentLoans.map(renderLentCard)}
            </div>
          ) : (
            <div className="glass-card p-5 text-center text-dim mb-4">
              <HandCoins size={40} className="mb-2 text-dim" />
              <h6 className="fw-bold text-white mb-1">No Money Lent Out Currently</h6>
              <p className="fs-8 max-w-md mx-auto mb-0">
                When you lend money to friends or colleagues, record it here to track promised due dates and generate verified received payment acknowledgements.
              </p>
            </div>
          )}
        </>
      )}

      {/* MODAL: Log Repayment */}
      {activeModal === 'repay' && selectedLoan && (
        <div
          className="modal show d-block"
          style={{ backgroundColor: 'rgba(0,0,0,0.75)', zIndex: 1060 }}
          onClick={() => setActiveModal(null)}
        >
          <div className="modal-dialog modal-dialog-centered" onClick={e => e.stopPropagation()}>
            <div className="modal-content glass-card p-4">
              <h5 className="modal-title fw-bold text-white mb-2">
                Log Repayment: {selectedLoan.loanName}
              </h5>
              <p className="text-dim fs-8 mb-3">
                Calculates Principal vs. Reducing-Balance Interest split and deducts from your selected account.
              </p>

              <form onSubmit={handleRepaySubmit}>
                <div className="mb-3">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1">Repayment Type</label>
                  <select
                    className="form-select form-control-custom"
                    value={repaymentType}
                    onChange={e => setRepaymentType(e.target.value)}
                  >
                    <option value="Monthly EMI">Monthly EMI (Regular)</option>
                    <option value="Prepayment">Prepayment / Lump Sum (Direct Principal Cut)</option>
                    <option value="Interest Only">Interest Only (Servicing)</option>
                  </select>
                </div>

                <div className="mb-3">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1">Payment Amount (₹)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    pattern="[0-9]*\.?[0-9]*"
                    className="form-control form-control-custom mono-font fs-4 text-white"
                    value={repayAmount}
                    onChange={e => {
                      const val = e.target.value;
                      if (val === '' || /^\d*\.?\d*$/.test(val)) setRepayAmount(val);
                    }}
                    required
                  />
                </div>

                {/* Deduct From Account (Bank / Cash) Selector */}
                <div className="mb-3">
                  <div className="d-flex align-items-center justify-content-between mb-1">
                    <label className="text-dim fs-8 fw-bold text-uppercase mb-0">
                      Paid From Account (Deduct Balance)
                    </label>
                    <span className="text-info fs-9">Real-time DB deduction</span>
                  </div>
                  <div className="d-flex flex-column gap-1.5">
                    {(bankAccounts && bankAccounts.length > 0
                      ? bankAccounts
                      : [
                          { id: 2, bankName: 'HDFC Bank', currentBalance: 4841.58, accountType: 'Salary Account' },
                          { id: 1, bankName: 'Canara Bank', currentBalance: 865.95, accountType: 'Savings Account' },
                          { id: 3, bankName: 'Cash in Hand', currentBalance: 0, accountType: 'Cash Wallet' }
                        ]
                    ).map(acc => {
                      const isSelected = repayBankId === acc.id;
                      const numRepay = parseFloat(repayAmount) || 0;
                      const balAfter = Math.round((Number(acc.currentBalance) - numRepay) * 100) / 100;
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
                          onClick={() => setRepayBankId(acc.id)}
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
                            {isSelected && numRepay > 0 && (
                              <div className={`fs-9 mono-font ${balAfter < 0 ? 'text-danger fw-bold' : 'text-emerald'}`}>
                                Rem: {formatINR(balAfter)}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Live Real-Time Calculation & Outstanding Preview */}
                {selectedLoan && (
                  <div
                    className="p-3 rounded-3 mb-3"
                    style={{
                      background: 'rgba(16, 185, 129, 0.06)',
                      border: '1px solid rgba(16, 185, 129, 0.2)'
                    }}
                  >
                    <div className="d-flex align-items-center justify-content-between mb-1.5 fs-8">
                      <span className="text-dim">Current Loan Outstanding:</span>
                      <span className="mono-font fw-semibold text-white">
                        {formatINR(selectedLoan.currentOutstanding)}
                      </span>
                    </div>
                    <div className="d-flex align-items-center justify-content-between mb-1.5 fs-8">
                      <span className="text-dim">Repayment Outflow:</span>
                      <span className="mono-font fw-bold text-emerald">
                        - {formatINR(parseFloat(repayAmount) || 0)}
                      </span>
                    </div>
                    <div className="d-flex align-items-center justify-content-between pt-1.5 border-top border-white border-opacity-10 fs-8">
                      <span className="text-light fw-semibold">New Outstanding Balance:</span>
                      <span className="mono-font fw-bold text-white fs-7">
                        {formatINR(
                          Math.max(
                            0,
                            selectedLoan.currentOutstanding -
                              (repaymentType === 'Interest Only' ? 0 : (parseFloat(repayAmount) || 0))
                          )
                        )}
                      </span>
                    </div>
                  </div>
                )}

                <div className="mb-3">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1">Payment Date</label>
                  <input
                    type="date"
                    className="ios-date-picker"
                    value={repayDate}
                    onChange={e => setRepayDate(e.target.value)}
                    required
                  />
                </div>

                <div className="d-flex gap-2">
                  <button
                    type="submit"
                    className="btn btn-success flex-grow-1 fw-bold py-2"
                    disabled={isSubmitting}
                  >
                    Confirm Repayment
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setActiveModal(null)}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Adjust Balance */}
      {activeModal === 'adjust' && selectedLoan && (
        <div
          className="modal show d-block"
          style={{ backgroundColor: 'rgba(0,0,0,0.75)', zIndex: 1060 }}
          onClick={() => setActiveModal(null)}
        >
          <div className="modal-dialog modal-dialog-centered" onClick={e => e.stopPropagation()}>
            <div className="modal-content glass-card p-4">
              <h5 className="modal-title fw-bold text-white mb-2">
                Adjust Opening Balance: {selectedLoan.loanName}
              </h5>

              <form onSubmit={handleAdjustSubmit}>
                <div className="mb-3">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1">
                    Current Outstanding (₹)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    pattern="[0-9]*\.?[0-9]*"
                    className="form-control form-control-custom mono-font fs-5 text-white"
                    value={adjustBalance}
                    onChange={e => {
                      const val = e.target.value;
                      if (val === '' || /^\d*\.?\d*$/.test(val)) setAdjustBalance(val);
                    }}
                    required
                  />
                </div>

                <div className="mb-3">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1">Monthly EMI (₹)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    pattern="[0-9]*\.?[0-9]*"
                    className="form-control form-control-custom mono-font"
                    value={adjustEmi}
                    onChange={e => {
                      const val = e.target.value;
                      if (val === '' || /^\d*\.?\d*$/.test(val)) setAdjustEmi(val);
                    }}
                  />
                </div>

                <div className="mb-3">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1">
                    Annual Interest Rate (%)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    pattern="[0-9]*\.?[0-9]*"
                    className="form-control form-control-custom mono-font"
                    value={adjustRate}
                    onChange={e => {
                      const val = e.target.value;
                      if (val === '' || /^\d*\.?\d*$/.test(val)) setAdjustRate(val);
                    }}
                  />
                </div>

                <div className="d-flex gap-2">
                  <button
                    type="submit"
                    className="btn btn-primary flex-grow-1 fw-bold py-2"
                    disabled={isSubmitting}
                  >
                    Update Balance
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setActiveModal(null)}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Amortization Schedule */}
      {activeModal === 'schedule' && selectedLoan && (
        <div
          className="modal show d-block"
          style={{ backgroundColor: 'rgba(0,0,0,0.85)', zIndex: 1060 }}
          onClick={() => setActiveModal(null)}
        >
          <div
            className="modal-dialog modal-dialog-centered modal-xl modal-dialog-scrollable"
            onClick={e => e.stopPropagation()}
          >
            <div className="modal-content glass-card p-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <div>
                  <h5 className="modal-title fw-bold text-white mb-0">
                    {selectedLoan.loanName} — Reducing Balance Schedule
                  </h5>
                  <span className="text-dim fs-8">
                    Principal: {formatINR(selectedLoan.currentOutstanding)} | Rate:{' '}
                    {selectedLoan.interestRateAnnual}% APR | EMI: {formatINR(selectedLoan.monthlyEMI)}
                  </span>
                </div>
                <button
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => setActiveModal(null)}
                >
                  Close
                </button>
              </div>

              {amortizationResult ? (
                <div>
                  <div className="row g-2 mb-3">
                    <div className="col-4">
                      <div className="p-2 rounded bg-dark border border-white border-opacity-10 text-center">
                        <span className="text-dim fs-8 d-block">Total Interest Payable</span>
                        <span className="mono-font fw-bold text-warning">
                          {formatINR(amortizationResult.totalInterest)}
                        </span>
                      </div>
                    </div>
                    <div className="col-4">
                      <div className="p-2 rounded bg-dark border border-white border-opacity-10 text-center">
                        <span className="text-dim fs-8 d-block">Total Repayment</span>
                        <span className="mono-font fw-bold text-white">
                          {formatINR(amortizationResult.totalPayment)}
                        </span>
                      </div>
                    </div>
                    <div className="col-4">
                      <div className="p-2 rounded bg-dark border border-white border-opacity-10 text-center">
                        <span className="text-dim fs-8 d-block">Estimated Debt Free Date</span>
                        <span className="mono-font fw-bold text-success">
                          {amortizationResult.estimatedMaturityDate || 'N/A'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="table-responsive" style={{ maxHeight: '380px' }}>
                    <table className="table table-dark table-hover table-sm mono-font fs-8 align-middle mb-0">
                      <thead>
                        <tr className="text-dim">
                          <th>#</th>
                          <th>Payment Date</th>
                          <th>Beginning Balance</th>
                          <th>EMI Amount</th>
                          <th>Principal Component</th>
                          <th>Interest Component</th>
                          <th>Ending Balance</th>
                        </tr>
                      </thead>
                      <tbody>
                        {amortizationResult.schedule.map(row => (
                          <tr key={row.installmentNumber}>
                            <td>{row.installmentNumber}</td>
                            <td>{row.paymentDate}</td>
                            <td>{formatINR(row.beginningBalance)}</td>
                            <td className="text-white fw-bold">{formatINR(row.emi)}</td>
                            <td className="text-success">{formatINR(row.principalComponent)}</td>
                            <td className="text-warning">{formatINR(row.interestComponent)}</td>
                            <td>{formatINR(row.endingBalance)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="text-center py-5 text-dim">
                  Calculating reducing-balance amortization schedule...
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* EMI Commitments Configuration Modal */}
      <EmiCommitmentsModal
        isOpen={isEmiConfigOpen}
        onClose={() => setIsEmiConfigOpen(false)}
        loans={loans}
        onRefresh={onRefresh}
      />

      {/* Received Payment Acknowledgement Modal */}
      <ReceivedAcknowledgementModal
        isOpen={Boolean(acknowledgingLoan)}
        onClose={() => setAcknowledgingLoan(null)}
        loan={acknowledgingLoan}
        bankAccounts={bankAccounts}
        onSuccess={() => {
          onRefresh();
        }}
      />

      {/* Add New Debt or Money Lent Modal */}
      <AddLoanModal
        isOpen={isAddLoanOpen}
        onClose={() => setIsAddLoanOpen(false)}
        onRefresh={onRefresh}
        initialDirection={directionTab}
        bankAccounts={bankAccounts}
        loanCategories={loanCategories}
        onOpenCategoryManager={onOpenCategoryManager}
      />
    </div>
  );
};
