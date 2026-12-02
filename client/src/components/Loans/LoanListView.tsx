import React, { useState, useEffect, useMemo } from 'react';
import {
  Loan,
  formatINR,
  formatDateIndian,
  LoanRepayment,
  AmortizationCalculationResult,
  LoanType,
  LoanCategory,
  BankAccount,
  Expense,
  isDebtRepaymentExpense,
  computeLoanCycleStatus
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
  Receipt,
  Trash2,
  Edit2,
  Edit3,
  History,
  ListOrdered,
  X,
  Check,
  Search,
  Filter,
  ArrowUpRight,
  ArrowDownLeft,
  Share2,
  ChevronDown,
  ChevronUp,
  Award
} from 'lucide-react';
import { safeShareText } from '../../services/shareService';
import { api } from '../../services/api';
import { EmiCommitmentsModal } from './EmiCommitmentsModal';
import { ReceivedAcknowledgementModal } from './ReceivedAcknowledgementModal';
import { AddLoanModal } from './AddLoanModal';
import { DebtPrepaymentSimulator } from './DebtPrepaymentSimulator';
import { DeleteConfirmModal } from '../Common/DeleteConfirmModal';
import { MobileBottomSheet } from '../Layout/MobileBottomSheet';
import { haptics } from '../../utils/haptics';

interface Props {
  loans: Loan[];
  expenses?: Expense[];
  bankAccounts?: BankAccount[];
  loanCategories?: LoanCategory[];
  onOpenCategoryManager?: () => void;
  monthlyIncome?: number;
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
  expenses = [],
  bankAccounts = [],
  loanCategories = [],
  onOpenCategoryManager,
  monthlyIncome = 0,
  onRefresh
}) => {
  const [directionTab, setDirectionTab] = useState<'BORROWED' | 'LENT' | 'HISTORY'>('BORROWED');
  const [selectedLoan, setSelectedLoan] = useState<Loan | null>(null);
  const [activeModal, setActiveModal] = useState<'repay' | 'adjust' | 'schedule' | 'create' | 'edit-loan' | 'edit-repayment' | null>(null);
  const [scheduleTab, setScheduleTab] = useState<'history' | 'amortization'>('history');
  const [closedModalType, setClosedModalType] = useState<'BORROWED' | 'LENT' | null>(null);
  const [loadingSchedule, setLoadingSchedule] = useState(false);
  const [expandedLoanIds, setExpandedLoanIds] = useState<Record<number, boolean>>({});
  const toggleLoanExpand = (id: number) => {
    haptics.light();
    setExpandedLoanIds(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // Global Repayments Ledger
  const [allRepayments, setAllRepayments] = useState<LoanRepayment[]>([]);
  const [loadingRepayments, setLoadingRepayments] = useState(false);
  const [repaymentSearch, setRepaymentSearch] = useState('');
  const [selectedLoanFilter, setSelectedLoanFilter] = useState<string>('ALL');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('ALL');

  const fetchGlobalRepayments = async () => {
    setLoadingRepayments(true);
    try {
      const data = await api.getAllLoanRepayments();
      setAllRepayments(data || []);
    } catch (err) {
      console.error('Failed to fetch all repayments:', err);
    } finally {
      setLoadingRepayments(false);
    }
  };

  useEffect(() => {
    fetchGlobalRepayments();
  }, [loans]);

  const filteredRepayments = useMemo(() => {
    return allRepayments.filter(r => {
      const matchesSearch = !repaymentSearch ||
        (r.loanName || '').toLowerCase().includes(repaymentSearch.toLowerCase()) ||
        (r.repaymentType || '').toLowerCase().includes(repaymentSearch.toLowerCase()) ||
        (r.notes || '').toLowerCase().includes(repaymentSearch.toLowerCase()) ||
        (r.bankName || '').toLowerCase().includes(repaymentSearch.toLowerCase());

      const matchesLoan = selectedLoanFilter === 'ALL' || String(r.loanId) === selectedLoanFilter;
      const matchesType = selectedTypeFilter === 'ALL' || r.repaymentType === selectedTypeFilter;

      return matchesSearch && matchesLoan && matchesType;
    });
  }, [allRepayments, repaymentSearch, selectedLoanFilter, selectedTypeFilter]);

  const totalPaidAll = allRepayments.reduce((s, r) => s + (r.totalPaid || 0), 0);
  const totalPrincipalAll = allRepayments.reduce((s, r) => s + (r.principalComponent || 0), 0);
  const totalInterestAll = allRepayments.reduce((s, r) => s + (r.interestComponent || 0), 0);

  // Repayment to edit
  const [selectedRepayment, setSelectedRepayment] = useState<LoanRepayment | null>(null);
  const [editRepayAmount, setEditRepayAmount] = useState('');
  const [editRepayDate, setEditRepayDate] = useState('');
  const [editRepayType, setEditRepayType] = useState('Monthly EMI');
  const [editRepayBankId, setEditRepayBankId] = useState<number | undefined>(undefined);

  // Loan to edit
  const [editLoanName, setEditLoanName] = useState('');
  const [editLoanType, setEditLoanType] = useState('Bank Loan');
  const [editLoanPrincipal, setEditLoanPrincipal] = useState('');
  const [editLoanOutstanding, setEditLoanOutstanding] = useState('');
  const [editLoanEmi, setEditLoanEmi] = useState('');
  const [editLoanRate, setEditLoanRate] = useState('');
  const [editLoanEmiDay, setEditLoanEmiDay] = useState('5');
  const [editLoanDueDate, setEditLoanDueDate] = useState('');
  const [editLoanBorrower, setEditLoanBorrower] = useState('');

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

  // Partition loans (Active vs Fully Closed / Paid Off)
  const borrowedLoans = loans.filter(l => l.direction !== 'LENT');
  const activeBorrowedLoans = borrowedLoans.filter(l => Number(l.currentOutstanding || 0) > 0);
  const closedBorrowedLoans = borrowedLoans.filter(l => Number(l.currentOutstanding || 0) <= 0);

  const lentLoans = loans.filter(l => l.direction === 'LENT');
  const activeLentLoans = lentLoans.filter(l => Number(l.currentOutstanding || 0) > 0);
  const closedLentLoans = lentLoans.filter(l => Number(l.currentOutstanding || 0) <= 0);

  // Debt & EMI Outflows logged via Expenses module (e.g., Loan EMI, Credit Card Repayment, Gold Loan Interest)
  const debtExpenses = useMemo(() => {
    return (expenses || [])
      .filter(isDebtRepaymentExpense)
      .sort((a, b) => (b.expenseDate || '').localeCompare(a.expenseDate || ''));
  }, [expenses]);

  const totalCombinedRepaymentCount = allRepayments.length + debtExpenses.length;

  // Borrowed summary calculations
  const totalDebt = activeBorrowedLoans.reduce((sum, l) => sum + Number(l.currentOutstanding || 0), 0);
  const totalMonthlyCommitment = activeBorrowedLoans.filter(l => l.isEmiActive !== false).reduce((sum, l) => sum + Number(l.monthlyEMI || 0), 0);
  const totalPrincipal = borrowedLoans.reduce((sum, l) => sum + Number(l.originalPrincipal || 0), 0);
  const overallRepaid = Math.max(0, totalPrincipal - totalDebt);
  const overallRepaidPct = totalPrincipal > 0 ? Math.round((overallRepaid / totalPrincipal) * 100) : 0;

  // Lent summary calculations
  const totalLentOutstanding = activeLentLoans.reduce((sum, l) => sum + Number(l.currentOutstanding || 0), 0);
  const totalLentPrincipal = lentLoans.reduce((sum, l) => sum + Number(l.originalPrincipal || 0), 0);
  const totalLentRecovered = Math.max(0, totalLentPrincipal - totalLentOutstanding);

  // Group ONLY active borrowed loans by category (closed loans appear in dedicated Separate Details modal)
  const bankLoans = activeBorrowedLoans.filter(l => l.loanType === 'Bank Loan');
  const cardLoans = activeBorrowedLoans.filter(l => l.loanType === 'Credit Card');
  const goldLoans = activeBorrowedLoans.filter(l => l.loanType === 'Gold Loan');
  const informalLoans = activeBorrowedLoans.filter(l => l.loanType === 'Informal Borrowing');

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
    setScheduleTab('history');
    setRepaymentsHistory([]);
    setAmortizationResult(null);
    setLoadingSchedule(true);
    setActiveModal('schedule');
    try {
      const data = await api.getLoanById(loan.id);
      setAmortizationResult(data.amortization);
      setRepaymentsHistory(data.repayments || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingSchedule(false);
    }
  };

  const openEditLoanModal = (loan: Loan) => {
    setSelectedLoan(loan);
    setEditLoanName(loan.loanName);
    setEditLoanType(loan.loanType);
    setEditLoanPrincipal(loan.originalPrincipal.toString());
    setEditLoanOutstanding(loan.currentOutstanding.toString());
    setEditLoanEmi((loan.monthlyEMI || 0).toString());
    setEditLoanRate((loan.interestRateAnnual || 0).toString());
    setEditLoanEmiDay((loan.emiDayOfMonth || 5).toString());
    setEditLoanDueDate(loan.dueDate || '');
    setEditLoanBorrower(loan.borrowerName || '');
    setActiveModal('edit-loan');
  };

  const [loanToDelete, setLoanToDelete] = useState<Loan | null>(null);
  const [repaymentToDelete, setRepaymentToDelete] = useState<LoanRepayment | null>(null);
  const [isDeletingRecord, setIsDeletingRecord] = useState(false);

  const handleDeleteLoan = (loan: Loan) => {
    setLoanToDelete(loan);
    haptics.light();
  };

  const confirmDeleteLoan = async () => {
    if (!loanToDelete) return;
    setIsDeletingRecord(true);
    haptics.warning();
    try {
      await api.deleteLoan(loanToDelete.id);
      haptics.success();
      setLoanToDelete(null);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to delete loan');
    } finally {
      setIsDeletingRecord(false);
    }
  };

  const handleEditLoanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLoan) return;
    setIsSubmitting(true);
    try {
      await api.updateLoan(selectedLoan.id, {
        loanName: editLoanName.trim(),
        loanType: editLoanType as any,
        originalPrincipal: parseFloat(editLoanPrincipal) || 0,
        currentOutstanding: parseFloat(editLoanOutstanding) || 0,
        monthlyEMI: parseFloat(editLoanEmi) || 0,
        interestRateAnnual: parseFloat(editLoanRate) || 0,
        emiDayOfMonth: parseInt(editLoanEmiDay, 10) || 5,
        dueDate: editLoanDueDate || undefined,
        borrowerName: editLoanBorrower.trim() || undefined
      });
      setActiveModal(null);
      fetchGlobalRepayments();
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to update loan');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEditRepaymentModal = (rep: LoanRepayment) => {
    setSelectedRepayment(rep);
    const associatedLoan = loans.find(l => l.id === rep.loanId) || selectedLoan;
    if (associatedLoan) setSelectedLoan(associatedLoan);
    setEditRepayAmount(rep.totalPaid.toString());
    setEditRepayDate(rep.paymentDate);
    setEditRepayType(rep.repaymentType || 'Monthly EMI');
    setEditRepayBankId(rep.depositedBankAccountId);
    setActiveModal('edit-repayment');
  };

  const handleDeleteRepayment = (rep: LoanRepayment) => {
    setRepaymentToDelete(rep);
    haptics.light();
  };

  const confirmDeleteRepayment = async () => {
    if (!repaymentToDelete) return;
    setIsDeletingRecord(true);
    haptics.warning();

    try {
      await api.deleteRepayment(repaymentToDelete.id);
      haptics.success();
      setRepaymentToDelete(null);
      if (selectedLoan) {
        try {
          const data = await api.getLoanById(selectedLoan.id);
          setSelectedLoan(data.loan);
          setAmortizationResult(data.amortization);
          setRepaymentsHistory(data.repayments || []);
        } catch (e) {}
      }
      fetchGlobalRepayments();
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to delete payment');
    } finally {
      setIsDeletingRecord(false);
    }
  };

  const handleEditRepaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRepayment || !selectedLoan) return;
    const numAmount = parseFloat(editRepayAmount);
    if (isNaN(numAmount) || numAmount <= 0) return;

    setIsSubmitting(true);
    try {
      const res = await api.updateRepayment(selectedRepayment.id, {
        totalPaid: numAmount,
        paymentDate: editRepayDate,
        repaymentType: editRepayType,
        bankAccountId: editRepayBankId
      });
      alert(res.message || 'Payment updated successfully.');
      setActiveModal(null);
      if (selectedLoan) {
        try {
          const data = await api.getLoanById(selectedLoan.id);
          setSelectedLoan(data.loan);
          setAmortizationResult(data.amortization);
          setRepaymentsHistory(data.repayments || []);
        } catch (e) {}
      }
      fetchGlobalRepayments();
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to update payment');
    } finally {
      setIsSubmitting(false);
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
      fetchGlobalRepayments();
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
      fetchGlobalRepayments();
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

            {/* Compact Auto-Debit & Quick Pay Strip */}
            {(() => {
              const dueDay = loan.emiDayOfMonth || 5;
              const cycleStatus = computeLoanCycleStatus(loan, allRepayments, debtExpenses);
              const isPaidCycle = Boolean(loan.isPaidForCurrentCycle || cycleStatus.isPaidForCurrentCycle);
              const daysLeft = cycleStatus.daysUntilNextEmi ?? 0;
              const isUrgent = !isPaidCycle && daysLeft <= 3;
              const hasActiveEmi = loan.isEmiActive !== false && Number(loan.monthlyEMI || 0) > 0;
              const isExpanded = Boolean(expandedLoanIds[loan.id]);
              const currentMonthShort = new Date().toLocaleDateString('en-IN', { month: 'short' });

              return (
                <>
                  <div className="d-flex align-items-center justify-content-between gap-2 mb-2.5">
                    <div className="d-flex align-items-center gap-1.5 flex-wrap">
                      {!hasActiveEmi ? (
                        <span className="badge-soft badge-soft-secondary fs-9 fw-bold">
                          EMI Paused / Flexible
                        </span>
                      ) : isPaidCycle ? (
                        <>
                          <span className="badge-soft badge-soft-success fs-9 fw-bold">
                            ✓ Paid for {currentMonthShort}
                          </span>
                          <span className="mono-font fs-9 text-dim">
                            Next in {daysLeft}d ({getOrdinalSuffix(dueDay)}) • EMI {formatINR(loan.monthlyEMI)}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className={`badge-soft fs-9 fw-bold ${isUrgent ? 'badge-soft-warning' : 'badge-soft-info'}`}>
                            {daysLeft === 0 ? '⚠️ Due TODAY' : `⏰ in ${daysLeft}d (${getOrdinalSuffix(dueDay)})`}
                          </span>
                          <span className="mono-font fs-9 text-dim">
                            EMI {formatINR(loan.monthlyEMI)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Primary Action Row: 1-Tap Pay EMI (or Prepay when cycle paid) + History + Expand Details */}
                  <div className="d-flex align-items-center gap-2 w-100">
                    {Number(loan.currentOutstanding || 0) > 0 && (
                      <button
                        type="button"
                        className={`btn btn-sm flex-fill fw-bold py-1.5 text-nowrap d-flex align-items-center justify-content-center gap-1 ${
                          isPaidCycle ? 'btn-outline-success' : 'btn-success'
                        }`}
                        style={isPaidCycle ? undefined : { background: '#10b981', borderColor: '#10b981' }}
                        onClick={() => openRepayModal(loan, isPaidCycle ? 'Prepayment' : 'Monthly EMI')}
                      >
                        <span>{isPaidCycle ? 'Prepay Extra' : 'Pay EMI'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-info py-1.5 px-2.5 text-nowrap d-flex align-items-center justify-content-center gap-1"
                      onClick={() => openScheduleModal(loan)}
                      title="View Repayment History & Schedule"
                    >
                      <History size={13} className="flex-shrink-0" />
                      <span className="fs-8 fw-semibold">History</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm py-1.5 px-2.5 text-nowrap d-flex align-items-center justify-content-center gap-1 border"
                      style={{
                        backgroundColor: 'var(--ios-surface-subtle, #1E293B)',
                        borderColor: 'var(--ios-border-hairline, #1F2937)',
                        color: 'var(--ios-text-secondary, #94A3B8)'
                      }}
                      onClick={() => toggleLoanExpand(loan.id)}
                    >
                      <span className="fs-8 fw-semibold">{isExpanded ? 'Less' : 'Details'}</span>
                      {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                  </div>

                  {/* Expandable Terms & Secondary Actions */}
                  {isExpanded && (
                    <div className="mt-3 pt-2.5 border-top border-white border-opacity-10 animate-fadeIn">
                      <div className="p-2.5 rounded-3 mb-2.5 fs-8 border" style={{ backgroundColor: 'var(--ios-surface-subtle, #1E293B)', borderColor: 'var(--ios-border-hairline, #1F2937)' }}>
                        <div className="d-flex justify-content-between mb-1">
                          <span className="text-dim">Monthly Commitment:</span>
                          <span className="mono-font fw-bold text-white">
                            {formatINR(loan.monthlyEMI)} {isGold ? '/mo interest' : ''}
                          </span>
                        </div>
                        {loan.maturityDate && (
                          <div className="d-flex justify-content-between mb-1">
                            <span className="text-dim">Target Maturity:</span>
                            <span className="mono-font text-light">{loan.maturityDate}</span>
                          </div>
                        )}
                        {loan.currentOutstanding > 0 && loan.monthlyEMI > 0 && (
                          <div className="d-flex justify-content-between align-items-center mt-1 pt-1 border-top border-white border-opacity-10">
                            <span className="text-dim">Debt-Free Runway:</span>
                            <span className="badge-soft badge-soft-success fs-9 fw-bold">
                              🏁 {(() => {
                                const months = Math.ceil(Number(loan.currentOutstanding) / Number(loan.monthlyEMI));
                                const d = new Date();
                                d.setMonth(d.getMonth() + months);
                                return `${d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })} (${months}m)`;
                              })()}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="d-flex flex-column gap-1.5">
                        <div className="d-flex align-items-center gap-1.5 w-100">
                          <button
                            type="button"
                            className="btn btn-sm flex-fill py-1.5 text-nowrap d-flex align-items-center justify-content-center gap-1 border"
                            style={{ backgroundColor: 'var(--ios-surface-subtle, #1E293B)', borderColor: 'var(--ios-border-hairline, #1F2937)', color: 'var(--ios-text-primary, #F8FAFC)' }}
                            onClick={() => openRepayModal(loan, 'Prepayment')}
                          >
                            <span>Prepay</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-info py-1.5 px-2.5 flex-fill d-flex align-items-center justify-content-center gap-1 text-nowrap"
                            onClick={() => openScheduleModal(loan)}
                            title="Payments & Schedule History"
                          >
                            <History size={13} className="flex-shrink-0" />
                            <span className="fs-8 fw-semibold">History</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary py-1.5 px-2.5 rounded-3 d-flex align-items-center justify-content-center gap-1 text-dim"
                            onClick={() => openEditLoanModal(loan)}
                            title="Edit Loan Details"
                          >
                            <Edit3 size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger py-1.5 px-2.5 rounded-3 d-flex align-items-center justify-content-center gap-1"
                            onClick={() => handleDeleteLoan(loan)}
                            title="Delete Loan"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>

                        {loan.loanType === 'Informal Borrowing' && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-success w-100 fw-semibold d-flex align-items-center justify-content-center gap-1.5 py-1 text-nowrap"
                            style={{ borderColor: 'rgba(37, 211, 102, 0.4)', color: '#25D366' }}
                            onClick={() => {
                              const amountStr = formatINR(loan.currentOutstanding);
                              const msg = `Hi, updating our ledger: current outstanding balance for "${loan.loanName}" is ${amountStr}.`;
                              safeShareText('Loan Balance Update', msg);
                            }}
                          >
                            <Share2 size={13} />
                            <span>Share Balance on WhatsApp</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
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

          {/* Action Buttons (2-Row Responsive Layout) */}
          <div className="pt-2 border-top border-white border-opacity-10 d-flex flex-column gap-1.5">
            <button
              className="btn btn-sm btn-success w-100 fw-bold d-flex align-items-center justify-content-center gap-1.5 py-1.5 text-nowrap"
              style={{ background: 'linear-gradient(135deg, #30d158 0%, #249d42 100%)', border: 'none' }}
              onClick={() => setAcknowledgingLoan(loan)}
            >
              <CheckCircle2 size={14} className="flex-shrink-0" />
              <span>Acknowledge Repayment</span>
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-success w-100 fw-semibold d-flex align-items-center justify-content-center gap-1.5 py-1 text-nowrap"
              style={{ borderColor: 'rgba(37, 211, 102, 0.4)', color: '#25D366' }}
              onClick={() => {
                const contact = loan.borrowerName || 'Friend';
                const amountStr = formatINR(loan.currentOutstanding);
                const upi = localStorage.getItem('finTracker_my_upi') || 'hemanth@okhdfcbank';
                const msg = `Hi ${contact}, hope you are doing well!\n\nJust a gentle reminder regarding the pending amount of ${amountStr} for "${loan.loanName}".\n\nYou can pay directly via UPI: ${upi}\nOr tap: upi://pay?pa=${upi}&pn=Hemanth&am=${loan.currentOutstanding}&cu=INR\n\nThanks!`;
                safeShareText('Payment Reminder', msg);
              }}
            >
              <Share2 size={13} />
              <span>WhatsApp Payment Reminder</span>
            </button>
            <div className="d-flex align-items-center gap-1.5 w-100">
              <button
                className="btn btn-sm btn-outline-info py-1 px-2.5 flex-fill d-flex align-items-center justify-content-center gap-1 text-nowrap"
                onClick={() => openScheduleModal(loan)}
                title="Receipts & Repayment History"
              >
                <History size={13} className="flex-shrink-0" />
                <span className="fs-8 fw-semibold">History</span>
              </button>
              <button
                className="btn btn-sm btn-outline-secondary py-1 px-2.5 rounded-3 d-flex align-items-center justify-content-center gap-1 text-dim"
                onClick={() => openEditLoanModal(loan)}
                title="Edit Lent Details"
              >
                <Edit3 size={13} />
                <span className="fs-8">Edit</span>
              </button>
              <button
                className="btn btn-sm btn-outline-danger py-1 px-2.5 rounded-3 d-flex align-items-center justify-content-center gap-1"
                onClick={() => handleDeleteLoan(loan)}
                title="Delete Record"
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        width: '100%',
        paddingBottom: '120px',
      }}
    >
      {/* Top Bar with Segmented Control & + Add Debt / Loan Button */}
      <div className="d-flex flex-column flex-sm-row justify-content-between align-items-stretch align-items-sm-center gap-2 mb-4">
        {/* Segmented Switch for Debts I Owe vs Money Lent vs Repayment Ledger */}
        <div className="ios-segmented-control" style={{ maxWidth: '640px' }}>
          <button
            type="button"
            className={`ios-segment-btn text-nowrap ${directionTab === 'BORROWED' ? 'active' : ''}`}
            onClick={() => setDirectionTab('BORROWED')}
          >
            <CreditCard size={14} className="flex-shrink-0 me-1" />
            <span>Debts<span className="d-none d-sm-inline"> I Owe</span></span>
            <span className="mono-font opacity-75 ms-1">({activeBorrowedLoans.length})</span>
          </button>
          <button
            type="button"
            className={`ios-segment-btn text-nowrap ${directionTab === 'LENT' ? 'active' : ''}`}
            onClick={() => setDirectionTab('LENT')}
          >
            <HandCoins size={14} className="flex-shrink-0 me-1" />
            <span>Lent<span className="d-none d-sm-inline"> Out</span></span>
            <span className="mono-font opacity-75 ms-1">({activeLentLoans.length})</span>
          </button>
          <button
            type="button"
            className={`ios-segment-btn text-nowrap ${directionTab === 'HISTORY' ? 'active' : ''}`}
            onClick={() => setDirectionTab('HISTORY')}
          >
            <History size={14} className="flex-shrink-0 me-1" />
            <span>Ledger<span className="d-none d-sm-inline"> History</span></span>
            <span className="mono-font opacity-75 ms-1">({totalCombinedRepaymentCount})</span>
          </button>
        </div>

        {/* Prominent Action Button: Add Debt / Record Loan */}
        <button
          type="button"
          className="btn btn-sm fw-bold d-flex align-items-center justify-content-center gap-1.5 px-3 py-2 rounded-4 text-white text-nowrap flex-shrink-0"
          style={{
            background: directionTab === 'BORROWED'
              ? 'linear-gradient(135deg, #6739B7 0%, #5f259f 100%)'
              : directionTab === 'LENT'
              ? 'linear-gradient(135deg, #30d158 0%, #249d42 100%)'
              : 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
            border: 'none',
            boxShadow: directionTab === 'BORROWED'
              ? '0 4px 14px rgba(103, 57, 183, 0.4)'
              : directionTab === 'LENT'
              ? '0 4px 14px rgba(48, 209, 88, 0.4)'
              : '0 4px 14px rgba(59, 130, 246, 0.4)'
          }}
          onClick={() => {
            if (directionTab === 'HISTORY') {
              const hdfc = loans.find(l => l.id === 1) || loans[0];
              if (hdfc) openRepayModal(hdfc, 'Prepayment');
            } else {
              setIsAddLoanOpen(true);
            }
          }}
        >
          <Plus size={16} className="flex-shrink-0" />
          <span className="text-nowrap">
            {directionTab === 'BORROWED'
              ? 'Add Debt'
              : directionTab === 'LENT'
              ? 'Record Lent'
              : 'Log Repay'}
          </span>
        </button>
      </div>

      {directionTab === 'HISTORY' ? (
        /* ================================================================ */
        /* COMPREHENSIVE REPAYMENTS & DEBTS SETTLEMENT HISTORY LEDGER      */
        /* ================================================================ */
        <div>
          {/* Top Summary Banner */}
          <div className="glass-card p-4 mb-4 border-info border-opacity-30">
            <div className="row g-4 align-items-center">
              <div className="col-12 col-md-4">
                <span className="text-dim fs-7 text-uppercase fw-bold d-block mb-1">
                  Total Repayments Logged
                </span>
                <div className="fs-1 fw-bold mono-font text-white">
                  {formatINR(totalPaidAll)}
                </div>
                <span className="text-dim fs-8">{allRepayments.length} total payments recorded</span>
              </div>

              <div className="col-12 col-md-4 border-start-md border-white border-opacity-10">
                <span className="text-dim fs-7 text-uppercase fw-bold d-block mb-1">
                  Principal Debt Extinguished
                </span>
                <div className="fs-2 fw-bold mono-font text-success">
                  {formatINR(totalPrincipalAll)}
                </div>
                <span className="text-dim fs-8">Direct cut to total liabilities</span>
              </div>

              <div className="col-12 col-md-4 border-start-md border-white border-opacity-10">
                <span className="text-dim fs-7 text-uppercase fw-bold d-block mb-1">
                  Interest Servicing Paid
                </span>
                <div className="fs-2 fw-bold mono-font text-warning">
                  {formatINR(totalInterestAll)}
                </div>
                <span className="text-dim fs-8">Financing cost to banks / financiers</span>
              </div>
            </div>
          </div>

          {/* Quick Action Banner for ₹10,000 Repayment */}
          <div
            className="p-3 rounded-4 mb-4 d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-3"
            style={{
              background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.12) 0%, rgba(16, 185, 129, 0.08) 100%)',
              border: '1px solid rgba(59, 130, 246, 0.3)'
            }}
          >
            <div className="d-flex align-items-center gap-2.5">
              <div className="rounded-circle p-2 bg-primary bg-opacity-20 text-primary">
                <Sparkles size={20} />
              </div>
              <div>
                <div className="text-white fw-bold fs-7">
                  Log your ₹10,000 Prepayment for HDFC Personal Loan?
                </div>
                <div className="text-dim fs-8">
                  The previous ₹1,00,000 entry was entered with an extra zero and was reversed. You can log your intended ₹10,000 payment here.
                </div>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-sm btn-success fw-bold px-3 py-2 text-nowrap"
              onClick={() => {
                const hdfcLoan = loans.find(l => l.id === 1) || loans[0];
                if (hdfcLoan) {
                  openRepayModal(hdfcLoan, 'Prepayment');
                  setRepayAmount('10000');
                }
              }}
            >
              + Record ₹10,000 Prepayment
            </button>
          </div>

          {/* Search & Filters */}
          <div className="glass-card p-3 mb-3">
            <div className="row g-2 align-items-center">
              <div className="col-12 col-md-5">
                <div className="position-relative">
                  <Search size={15} className="position-absolute top-50 start-0 translate-middle-y ms-3 text-dim" />
                  <input
                    type="text"
                    className="form-control form-control-custom ps-5 fs-8 text-white"
                    placeholder="Search by loan, account, notes, receipt..."
                    value={repaymentSearch}
                    onChange={e => setRepaymentSearch(e.target.value)}
                  />
                </div>
              </div>

              <div className="col-6 col-md-3">
                <select
                  className="form-select form-control-custom fs-8 text-white"
                  value={selectedLoanFilter}
                  onChange={e => setSelectedLoanFilter(e.target.value)}
                >
                  <option value="ALL">All Loans & Debts</option>
                  {loans.map(l => (
                    <option key={l.id} value={String(l.id)}>
                      {l.loanName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-6 col-md-3">
                <select
                  className="form-select form-control-custom fs-8 text-white"
                  value={selectedTypeFilter}
                  onChange={e => setSelectedTypeFilter(e.target.value)}
                >
                  <option value="ALL">All Payment Types</option>
                  <option value="Monthly EMI">Monthly EMI</option>
                  <option value="Prepayment">Prepayment</option>
                  <option value="Interest Only">Interest Only</option>
                  <option value="Payment Received">Payment Received</option>
                </select>
              </div>

              <div className="col-12 col-md-1 text-end">
                <button
                  className="btn btn-sm btn-outline-secondary w-100 fs-8 py-2"
                  onClick={fetchGlobalRepayments}
                  title="Refresh Repayments"
                >
                  Sync
                </button>
              </div>
            </div>
          </div>

          {/* Full Table */}
          {loadingRepayments ? (
            <div className="glass-card p-5 text-center text-dim fs-8">
              Loading repayment records...
            </div>
          ) : filteredRepayments.length === 0 && debtExpenses.length === 0 ? (
            <div className="glass-card p-5 text-center text-dim">
              <Receipt size={40} className="mb-2 text-dim opacity-50" />
              <h6 className="fw-bold text-white mb-1">No Repayments Found</h6>
              <p className="fs-8 max-w-sm mx-auto mb-3">
                {repaymentSearch || selectedLoanFilter !== 'ALL'
                  ? 'No payments match your search or filter criteria.'
                  : 'No loan repayments or debt recoveries have been logged yet.'}
              </p>
            </div>
          ) : (
            <div className="d-flex flex-column gap-3">
              {filteredRepayments.length > 0 && (
                <div className="glass-card p-3 p-xl-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <div className="d-flex align-items-center gap-2">
                  <Receipt size={17} className="text-info" />
                  <h6 className="fw-bold text-white mb-0 fs-7">
                    Repayment History Records ({filteredRepayments.length})
                  </h6>
                </div>
                <span className="text-dim fs-9">Real-time verified records</span>
              </div>

              {/* Mobile Card List View (< 768px) */}
              <div className="d-md-none d-flex flex-column gap-2 mb-2">
                {filteredRepayments.map(rep => (
                  <div
                    key={rep.id}
                    className="p-3 rounded-3 border border-white border-opacity-10"
                    style={{ background: 'rgba(255, 255, 255, 0.03)' }}
                  >
                    <div className="d-flex justify-content-between align-items-start mb-1.5">
                      <div>
                        <div className="fw-bold text-white fs-7">{rep.loanName || `Loan #${rep.loanId}`}</div>
                        <div className="d-flex align-items-center gap-1.5 fs-8 text-dim mt-0.5">
                          <span>{formatDateIndian(rep.paymentDate)}</span>
                          <span>•</span>
                          <span className={`badge-soft ${
                            rep.repaymentType === 'Prepayment' ? 'badge-soft-success' :
                            rep.repaymentType === 'Interest Only' ? 'badge-soft-warning' :
                            rep.repaymentType === 'Payment Received' ? 'badge-soft-emerald' : 'badge-soft-info'
                          }`}>
                            {rep.repaymentType}
                          </span>
                        </div>
                      </div>
                      <div className="text-end">
                        <div className="mono-font fw-bold fs-6 text-white">{formatINR(rep.totalPaid)}</div>
                        <div className="fs-9 text-dim">{rep.bankName || 'Cash in Hand'}</div>
                      </div>
                    </div>

                    <div className="d-flex align-items-center justify-content-between pt-2 border-top border-white border-opacity-10 mt-1">
                      <div className="d-flex align-items-center gap-2 fs-9 mono-font">
                        <span className="text-success">Principal: {formatINR(rep.principalComponent || 0)}</span>
                        {Number(rep.interestComponent) > 0 && (
                          <span className="text-warning">Interest: {formatINR(rep.interestComponent || 0)}</span>
                        )}
                      </div>
                      <div className="d-flex align-items-center gap-1.5">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary py-1 px-2.5 rounded-3 fs-8 d-flex align-items-center gap-1"
                          onClick={() => openEditRepaymentModal(rep)}
                        >
                          <Edit2 size={12} /> Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger py-1 px-2.5 rounded-3 fs-8 d-flex align-items-center gap-1"
                          onClick={() => handleDeleteRepayment(rep)}
                        >
                          <Trash2 size={12} /> Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table View (>= 768px) */}
              <div className="table-responsive d-none d-md-block">
                <table className="table table-dark table-hover table-sm mono-font fs-8 align-middle mb-0">
                  <thead>
                    <tr className="text-dim">
                      <th>#</th>
                      <th>Payment Date</th>
                      <th>Loan / Debt Facility</th>
                      <th>Type</th>
                      <th>Total Paid</th>
                      <th>Principal</th>
                      <th>Interest</th>
                      <th>Bank / Cash Channel</th>
                      <th>Notes / Receipt</th>
                      <th className="text-end">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRepayments.map((rep, idx) => (
                      <tr key={rep.id}>
                        <td className="text-dim fs-9">{idx + 1}</td>
                        <td className="text-white fw-bold">{formatDateIndian(rep.paymentDate)}</td>
                        <td>
                          <span className="text-white fw-semibold">{rep.loanName || `Loan #${rep.loanId}`}</span>
                          <span className="text-dim fs-9 d-block">{rep.loanType}</span>
                        </td>
                        <td>
                          <span className={`badge-soft ${
                            rep.repaymentType === 'Prepayment' ? 'badge-soft-success' :
                            rep.repaymentType === 'Interest Only' ? 'badge-soft-warning' :
                            rep.repaymentType === 'Payment Received' ? 'badge-soft-emerald' : 'badge-soft-info'
                          }`}>
                            {rep.repaymentType}
                          </span>
                        </td>
                        <td className="text-white fw-bold fs-7">{formatINR(rep.totalPaid)}</td>
                        <td className="text-success">{formatINR(rep.principalComponent || 0)}</td>
                        <td className="text-warning">{formatINR(rep.interestComponent || 0)}</td>
                        <td>
                          <span className="text-light">{rep.bankName || 'Cash in Hand'}</span>
                        </td>
                        <td className="text-dim fs-9" style={{ maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {rep.notes || rep.receiptNumber || '—'}
                        </td>
                        <td className="text-end">
                          <div className="d-inline-flex gap-1.5">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary py-1 px-2 rounded-2"
                              title="Edit Repayment"
                              onClick={() => openEditRepaymentModal(rep)}
                            >
                              <Edit2 size={12} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger py-1 px-2 rounded-2"
                              title="Delete Mistaken Repayment"
                              onClick={() => handleDeleteRepayment(rep)}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
                </div>
              )}

              {/* Debt & EMI Expense Entries logged via Expense Tracker */}
              {debtExpenses.length > 0 && (
                <div className="glass-card p-3 p-xl-4 border-purple border-opacity-25">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <div className="d-flex align-items-center gap-2">
                      <CreditCard size={17} className="text-purple" />
                      <h6 className="fw-bold text-white mb-0 fs-7">
                        Debt & EMI Outflows from Expenses ({debtExpenses.length})
                      </h6>
                    </div>
                    <span className="text-dim fs-9">Logged via Expense Categories</span>
                  </div>
                  <div className="d-flex flex-column gap-2">
                    {debtExpenses.map(exp => (
                      <div
                        key={exp.id}
                        className="p-2.5 rounded-3 border border-white border-opacity-10 d-flex align-items-center justify-content-between gap-2"
                        style={{ background: 'rgba(139, 92, 246, 0.06)' }}
                      >
                        <div className="min-w-0">
                          <div className="fw-bold text-white fs-8 text-truncate">
                            {exp.categoryIcon || '🏦'} {exp.description || exp.categoryName}
                          </div>
                          <div className="fs-9 text-dim">
                            {formatDateIndian(exp.expenseDate)} • {exp.categoryName} • {exp.bankName || exp.paymentMethodName || 'UPI'}
                          </div>
                        </div>
                        <span className="mono-font fw-bold fs-7 text-white flex-shrink-0">
                          {formatINR(exp.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : directionTab === 'BORROWED' ? (
        <>
          {/* Top Debt Summary Banner */}
          <div className="glass-card p-4 mb-4 border-danger border-opacity-25" style={{ backgroundColor: "var(--ios-surface-card)" }}>
            <div className="row g-4 align-items-center">
              <div className="col-12 col-md-4">
                <span className="text-dim fs-7 text-uppercase fw-bold d-block mb-1">
                  Total Debt Outstanding
                </span>
                <div className="fs-1 fw-bold mono-font text-danger">
                  {formatINR(totalDebt)}
                </div>
                <span className="text-dim fs-8">
                  Across {activeBorrowedLoans.length} active facility{activeBorrowedLoans.length === 1 ? '' : 's'}
                  {closedBorrowedLoans.length > 0 ? ` • ${closedBorrowedLoans.length} closed` : ''}
                </span>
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
                  {monthlyIncome > 0
                    ? `${((totalMonthlyCommitment / monthlyIncome) * 100).toFixed(1)}% of ${formatINR(monthlyIncome)} monthly income`
                    : 'Active monthly debt obligations'}
                </span>
                {monthlyIncome > 0 && (
                  <div className="mt-1">
                    <span
                      className={`badge-soft fs-9 px-2 py-0.5 rounded-pill font-bold ${
                        (totalMonthlyCommitment / monthlyIncome) <= 0.35
                          ? 'badge-soft-success'
                          : (totalMonthlyCommitment / monthlyIncome) <= 0.5
                          ? 'badge-soft-warning'
                          : 'badge-soft-danger'
                      }`}
                    >
                      {(totalMonthlyCommitment / monthlyIncome) <= 0.35
                        ? '✓ Healthy (<35% DTI)'
                        : (totalMonthlyCommitment / monthlyIncome) <= 0.5
                        ? '⚠️ Moderate Burden (35-50% DTI)'
                        : '🚨 High Debt Burden (>50% DTI)'}
                    </span>
                  </div>
                )}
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

          {/* Interactive Debt Prepayment & Snowball Simulator */}
          <DebtPrepaymentSimulator loans={activeBorrowedLoans} />

          {/* Active Borrowed Facilities */}
          {activeBorrowedLoans.length === 0 && (
            <div className="glass-card p-4 text-center mb-4 border-success border-opacity-25">
              <Award size={36} className="text-success mb-2" />
              <h6 className="fw-bold text-white mb-1">No Active Debts Remaining</h6>
              <p className="fs-8 text-dim mb-0">
                {closedBorrowedLoans.length > 0
                  ? `All ${closedBorrowedLoans.length} borrowed loan(s) are fully paid off! View them in Closed Loans Details below.`
                  : 'You have no active loans or borrowings logged.'}
              </p>
            </div>
          )}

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

          {/* Separate Details Trigger Card for Fully Closed / Paid-Off Loans */}
          {closedBorrowedLoans.length > 0 && (
            <div
              className="glass-card p-3 mb-4 d-flex flex-column flex-sm-row align-items-start align-items-sm-center justify-content-between gap-2.5 border-success border-opacity-30"
              style={{ background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1) 0%, rgba(16, 185, 129, 0.03) 100%)' }}
            >
              <div className="d-flex align-items-center gap-2.5">
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                  style={{ width: '38px', height: '38px', backgroundColor: 'rgba(16, 185, 129, 0.2)', color: '#34D399' }}
                >
                  <Award size={19} />
                </div>
                <div>
                  <div className="fw-bold text-white fs-7">
                    Closed & Paid-Off Loans ({closedBorrowedLoans.length})
                  </div>
                  <div className="fs-8 text-dim">
                    Settled facilities ({formatINR(closedBorrowedLoans.reduce((s, l) => s + Number(l.originalPrincipal || 0), 0))} cleared) are kept separate from active debts.
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-outline-success fw-bold px-3 py-1.5 rounded-3 text-nowrap flex-shrink-0"
                onClick={() => {
                  haptics.light();
                  setClosedModalType('BORROWED');
                }}
              >
                View Closed Details →
              </button>
            </div>
          )}

          {/* Repayments History Table on Debts Tab */}
          <div className="glass-card p-4 mb-4 border-info border-opacity-20">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <div className="d-flex align-items-center gap-2">
                <History size={18} className="text-info" />
                <h6 className="fw-bold text-white mb-0">Loan & Debt Repayments History</h6>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-link text-info p-0 text-decoration-none fs-8 fw-bold d-flex align-items-center gap-1"
                onClick={() => setDirectionTab('HISTORY')}
              >
                View Full Repayment Ledger ({totalCombinedRepaymentCount}) →
              </button>
            </div>

            {allRepayments.length === 0 && debtExpenses.length === 0 ? (
              <div className="text-center py-4 text-dim fs-8">
                No repayments logged yet. Use "Pay EMI" or "Prepay" on any loan card above to log payments.
              </div>
            ) : (
              <>
                {allRepayments.length > 0 && (
                <>
                {/* Mobile Card List View (< 768px) */}
                <div className="d-md-none d-flex flex-column gap-2 mb-2">
                  {allRepayments.slice(0, 6).map(rep => (
                    <div
                      key={rep.id}
                      className="p-3 rounded-3 border border-white border-opacity-10"
                      style={{ background: 'rgba(255, 255, 255, 0.03)' }}
                    >
                      <div className="d-flex justify-content-between align-items-start mb-1.5">
                        <div>
                          <div className="fw-bold text-white fs-7">{rep.loanName || `Loan #${rep.loanId}`}</div>
                          <div className="d-flex align-items-center gap-1.5 fs-8 text-dim mt-0.5">
                            <span>{formatDateIndian(rep.paymentDate)}</span>
                            <span>•</span>
                            <span className={`badge-soft ${
                              rep.repaymentType === 'Prepayment' ? 'badge-soft-success' :
                              rep.repaymentType === 'Interest Only' ? 'badge-soft-warning' :
                              rep.repaymentType === 'Payment Received' ? 'badge-soft-emerald' : 'badge-soft-info'
                            }`}>
                              {rep.repaymentType}
                            </span>
                          </div>
                        </div>
                        <div className="text-end">
                          <div className="mono-font fw-bold fs-6 text-white">{formatINR(rep.totalPaid)}</div>
                          <div className="fs-9 text-dim">{rep.bankName || 'Cash in Hand'}</div>
                        </div>
                      </div>

                      <div className="d-flex flex-wrap align-items-center justify-content-between pt-2 border-top border-white border-opacity-10 mt-1 gap-2">
                        <div className="d-flex align-items-center gap-2 fs-9 mono-font">
                          <span className="text-success">Principal: {formatINR(rep.principalComponent || 0)}</span>
                          {Number(rep.interestComponent) > 0 && (
                            <span className="text-warning">Interest: {formatINR(rep.interestComponent || 0)}</span>
                          )}
                        </div>
                        <div className="d-flex align-items-center gap-1.5 ms-auto flex-shrink-0">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary py-1 px-2.5 rounded-3 fs-8 d-flex align-items-center gap-1"
                            onClick={() => openEditRepaymentModal(rep)}
                          >
                            <Edit2 size={12} /> Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger py-1 px-2.5 rounded-3 fs-8 d-flex align-items-center gap-1"
                            onClick={() => handleDeleteRepayment(rep)}
                          >
                            <Trash2 size={12} /> Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table View (>= 768px) */}
                <div className="table-responsive d-none d-md-block">
                  <table className="table table-dark table-hover table-sm mono-font fs-8 align-middle mb-0">
                    <thead>
                      <tr className="text-dim">
                        <th>Date</th>
                        <th>Facility</th>
                        <th>Type</th>
                        <th>Total Paid</th>
                        <th>Principal</th>
                        <th>Interest</th>
                        <th>Channel</th>
                        <th className="text-end">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allRepayments.slice(0, 6).map(rep => (
                        <tr key={rep.id}>
                          <td className="text-white fw-bold">{formatDateIndian(rep.paymentDate)}</td>
                          <td>
                            <span className="text-white">{rep.loanName || `Loan #${rep.loanId}`}</span>
                          </td>
                          <td>
                            <span className={`badge-soft ${
                              rep.repaymentType === 'Prepayment' ? 'badge-soft-success' :
                              rep.repaymentType === 'Interest Only' ? 'badge-soft-warning' :
                              rep.repaymentType === 'Payment Received' ? 'badge-soft-emerald' : 'badge-soft-info'
                            }`}>
                              {rep.repaymentType}
                            </span>
                          </td>
                          <td className="text-white fw-bold">{formatINR(rep.totalPaid)}</td>
                          <td className="text-success">{formatINR(rep.principalComponent || 0)}</td>
                          <td className="text-warning">{formatINR(rep.interestComponent || 0)}</td>
                          <td>
                            <span className="text-light">{rep.bankName || 'Cash in Hand'}</span>
                          </td>
                          <td className="text-end">
                            <div className="d-inline-flex gap-1.5">
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-primary py-1 px-2 rounded-2"
                                title="Edit Repayment"
                                onClick={() => openEditRepaymentModal(rep)}
                              >
                                <Edit2 size={12} />
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger py-1 px-2 rounded-2"
                                title="Delete Mistaken Repayment"
                                onClick={() => handleDeleteRepayment(rep)}
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                </>
                )}

                {debtExpenses.length > 0 && (
                  <div className={`${allRepayments.length > 0 ? 'mt-3 pt-3 border-top border-white border-opacity-10' : ''}`}>
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <span className="fs-8 fw-bold text-purple">
                        🏦 Debt & EMI Expense Entries ({debtExpenses.length})
                      </span>
                      <span className="fs-9 text-dim">Logged via Expense Categories</span>
                    </div>
                    <div className="d-flex flex-column gap-1.5">
                      {debtExpenses.slice(0, 6).map(exp => (
                        <div
                          key={exp.id}
                          className="p-2 rounded-3 border border-white border-opacity-10 d-flex align-items-center justify-content-between gap-2"
                          style={{ background: 'rgba(139, 92, 246, 0.06)' }}
                        >
                          <div className="min-w-0">
                            <div className="fw-bold text-white fs-8 text-truncate">
                              {exp.categoryIcon || '🏦'} {exp.description || exp.categoryName}
                            </div>
                            <div className="fs-9 text-dim">
                              {formatDateIndian(exp.expenseDate)} • {exp.categoryName} • {exp.bankName || exp.paymentMethodName || 'UPI'}
                            </div>
                          </div>
                          <span className="mono-font fw-bold fs-8 text-white flex-shrink-0">
                            {formatINR(exp.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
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
                <span className="text-dim fs-8">
                  Given across {activeLentLoans.length} active person(s)
                  {closedLentLoans.length > 0 ? ` • ${closedLentLoans.length} settled` : ''}
                </span>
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

          {activeLentLoans.length > 0 ? (
            <div className="row g-3 mb-4">
              {activeLentLoans.map(renderLentCard)}
            </div>
          ) : (
            <div className="glass-card p-5 text-center text-dim mb-4">
              <HandCoins size={40} className="mb-2 text-dim" />
              <h6 className="fw-bold text-white mb-1">No Active Money Lent Out</h6>
              <p className="fs-8 max-w-md mx-auto mb-0">
                {closedLentLoans.length > 0
                  ? `All ${closedLentLoans.length} lent record(s) have been recovered! View them in Closed Details below.`
                  : 'When you lend money to friends or colleagues, record it here to track promised due dates and generate verified received payment acknowledgements.'}
              </p>
            </div>
          )}

          {closedLentLoans.length > 0 && (
            <div
              className="glass-card p-3 mb-4 d-flex flex-column flex-sm-row align-items-start align-items-sm-center justify-content-between gap-2.5 border-success border-opacity-30"
              style={{ background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1) 0%, rgba(16, 185, 129, 0.03) 100%)' }}
            >
              <div className="d-flex align-items-center gap-2.5">
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                  style={{ width: '38px', height: '38px', backgroundColor: 'rgba(16, 185, 129, 0.2)', color: '#34D399' }}
                >
                  <CheckCircle2 size={19} />
                </div>
                <div>
                  <div className="fw-bold text-white fs-7">
                    Settled & Recovered Lent Loans ({closedLentLoans.length})
                  </div>
                  <div className="fs-8 text-dim">
                    Fully recovered records are stored separately from active receivables.
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-outline-success fw-bold px-3 py-1.5 rounded-3 text-nowrap flex-shrink-0"
                onClick={() => {
                  haptics.light();
                  setClosedModalType('LENT');
                }}
              >
                View Closed Details →
              </button>
            </div>
          )}
        </>
      )}

      {/* MODAL: Log Repayment */}
      <MobileBottomSheet
        isOpen={activeModal === 'repay' && Boolean(selectedLoan)}
        onClose={() => setActiveModal(null)}
        desktopMaxWidth="540px"
      >
        {selectedLoan && (
          <>
            <div className="d-flex justify-content-between align-items-center mb-2 flex-shrink-0">
              <div className="d-flex align-items-center gap-2">
                <div
                  className="d-flex align-items-center justify-content-center text-white fw-bold rounded-4 shadow-sm"
                  style={{
                    width: '38px',
                    height: '38px',
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
                  }}
                >
                  <Plus size={20} />
                </div>
                <div>
                  <h6 className="text-white fw-bold mb-0">Log Repayment: {selectedLoan.loanName}</h6>
                  <span className="text-dim fs-8">Direct balance deduction & bank reconciliation</span>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-link text-dim p-1"
                onClick={() => setActiveModal(null)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleRepaySubmit} className="d-flex flex-column flex-grow-1 overflow-hidden" style={{ minHeight: 0 }}>
              <div className="overflow-y-auto pe-1 flex-grow-1 d-flex flex-column gap-2.5" style={{ minHeight: 0, paddingBottom: '16px' }}>
                <div className="ios-section-card">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Repayment Type</label>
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

                <div className="ios-section-card">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <label className="text-dim fs-8 fw-bold text-uppercase mb-0">Payment Amount (₹) *</label>
                    {selectedLoan.monthlyEMI > 0 && (
                      <button
                        type="button"
                        className="btn btn-sm btn-link text-emerald p-0 text-decoration-none fs-8 fw-semibold"
                        onClick={() => setRepayAmount(selectedLoan.monthlyEMI.toString())}
                      >
                        Fill EMI (₹{selectedLoan.monthlyEMI})
                      </button>
                    )}
                  </div>
                  <div className="ios-input-group d-flex align-items-center gap-1">
                    <span className="mono-font fw-bold text-emerald fs-5">₹</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      pattern="[0-9]*\.?[0-9]*"
                      className="ios-input mono-font fs-4 fw-bold text-white"
                      value={repayAmount}
                      onChange={e => {
                        const val = e.target.value;
                        if (val === '' || /^\d*\.?\d*$/.test(val)) setRepayAmount(val);
                      }}
                      required
                    />
                  </div>
                </div>

                {/* Deduct From Account (Bank / Cash) Selector */}
                <div className="ios-section-card">
                  <div className="d-flex align-items-center justify-content-between mb-1.5">
                    <label className="text-dim fs-8 fw-bold text-uppercase mb-0">
                      Paid From Account (Deduct Balance)
                    </label>
                    <span className="text-info fs-9">Real-time verified deduction</span>
                  </div>
                  <div className="d-flex flex-column gap-1.5">
                    {bankAccounts && bankAccounts.length > 0 ? (
                      bankAccounts.map(acc => {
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
                      })
                    ) : (
                      <div className="p-2.5 rounded-3 text-center border border-white border-opacity-10 text-dim fs-8" style={{ background: 'rgba(255, 255, 255, 0.02)' }}>
                        No bank or cash accounts linked. You can still record this repayment without automatic balance deduction.
                      </div>
                    )}
                  </div>
                </div>

                {/* Live Real-Time Calculation & Outstanding Preview */}
                <div
                  className="p-3 rounded-3"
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

                <div className="ios-section-card">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Payment Date</label>
                  <input
                    type="date"
                    className="ios-date-picker"
                    value={repayDate}
                    onChange={e => setRepayDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              {/* Sticky Bottom Actions */}
              <div className="pt-2 border-top border-white border-opacity-10 mt-auto flex-shrink-0 pb-safe">
                <div className="d-flex gap-2">
                  <button
                    type="button"
                    className="btn btn-outline-secondary flex-1 py-2.5 rounded-4 fs-7"
                    onClick={() => setActiveModal(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-success flex-2 py-2.5 rounded-4 fw-bold fs-7 d-flex align-items-center justify-content-center gap-2"
                    style={{
                      background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                      border: 'none',
                      boxShadow: '0 6px 20px rgba(16, 185, 129, 0.4)'
                    }}
                    disabled={isSubmitting || !parseFloat(repayAmount)}
                  >
                    <Check size={17} />
                    <span>{isSubmitting ? 'Recording...' : 'Confirm Repayment'}</span>
                  </button>
                </div>
              </div>
            </form>
          </>
        )}
      </MobileBottomSheet>

      {/* MODAL: Adjust Balance */}
      <MobileBottomSheet
        isOpen={activeModal === 'adjust' && Boolean(selectedLoan)}
        onClose={() => setActiveModal(null)}
        desktopMaxWidth="480px"
      >
        {selectedLoan && (
          <>
            <div className="d-flex justify-content-between align-items-center mb-2 flex-shrink-0">
              <h6 className="modal-title fw-bold text-white mb-0">
                Adjust Opening Balance: {selectedLoan.loanName}
              </h6>
              <button
                type="button"
                className="btn btn-sm btn-link text-dim p-1"
                onClick={() => setActiveModal(null)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAdjustSubmit} className="d-flex flex-column flex-grow-1 overflow-hidden" style={{ minHeight: 0 }}>
              <div className="overflow-y-auto pe-1 flex-grow-1 d-flex flex-column gap-2" style={{ minHeight: 0, paddingBottom: '16px' }}>
                <div className="ios-section-card">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                    Current Outstanding (₹) *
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

                <div className="ios-section-card">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Monthly EMI (₹)</label>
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

                <div className="ios-section-card">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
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
              </div>

              <div className="pt-2 border-top border-white border-opacity-10 mt-auto flex-shrink-0 pb-safe">
                <div className="d-flex gap-2">
                  <button
                    type="button"
                    className="btn btn-outline-secondary flex-1 py-2.5 rounded-4 fs-7"
                    onClick={() => setActiveModal(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary flex-2 py-2.5 rounded-4 fw-bold fs-7"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? 'Updating...' : 'Update Balance'}
                  </button>
                </div>
              </div>
            </form>
          </>
        )}
      </MobileBottomSheet>

      {/* MODAL: History, Repayments & Amortization Schedule */}
      <MobileBottomSheet
        isOpen={activeModal === 'schedule' && Boolean(selectedLoan)}
        onClose={() => setActiveModal(null)}
        desktopMaxWidth="840px"
      >
        {selectedLoan && (
          <>
            <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-2 mb-2.5 flex-shrink-0">
              <div>
                <div className="d-flex align-items-center gap-2 mb-1">
                  <span className="badge-soft badge-soft-info">{selectedLoan.loanType}</span>
                  <span className="text-dim fs-8">Facility #{selectedLoan.id}</span>
                </div>
                <h5 className="modal-title fw-bold text-white mb-0 fs-6">
                  {selectedLoan.loanName}
                </h5>
                <span className="text-dim fs-8">
                  Outstanding: <strong className="text-warning mono-font">{formatINR(selectedLoan.currentOutstanding)}</strong> | Original: {formatINR(selectedLoan.originalPrincipal)} {selectedLoan.interestRateAnnual > 0 ? `| ${selectedLoan.interestRateAnnual}% APR` : ''}
                </span>
              </div>
              <div className="d-flex align-items-center gap-2">
                {selectedLoan.direction === 'LENT' ? (
                  <button
                    className="btn btn-sm btn-success fw-bold d-flex align-items-center gap-1"
                    onClick={() => {
                      setActiveModal(null);
                      setAcknowledgingLoan(selectedLoan);
                    }}
                  >
                    <CheckCircle2 size={15} /> Acknowledge Payment
                  </button>
                ) : (
                  <button
                    className="btn btn-sm btn-success fw-bold d-flex align-items-center gap-1"
                    onClick={() => {
                      openRepayModal(selectedLoan, 'Monthly EMI');
                    }}
                  >
                    <Plus size={15} /> Log Repayment
                  </button>
                )}
                <button
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => setActiveModal(null)}
                >
                  Close
                </button>
              </div>
            </div>

            {/* Segmented Switch: Payment History vs Amortization */}
            <div className="ios-segmented-control mb-3 flex-shrink-0" style={{ maxWidth: '440px' }}>
              <button
                type="button"
                className={`ios-segment-btn text-nowrap ${scheduleTab === 'history' ? 'active' : ''}`}
                onClick={() => setScheduleTab('history')}
              >
                <History size={14} className="flex-shrink-0 me-1" />
                <span>History</span>
                <span className="mono-font opacity-75 ms-1">({repaymentsHistory.length})</span>
              </button>
              <button
                type="button"
                className={`ios-segment-btn text-nowrap ${scheduleTab === 'amortization' ? 'active' : ''}`}
                onClick={() => setScheduleTab('amortization')}
              >
                <ListOrdered size={14} className="flex-shrink-0 me-1" />
                <span>Amortization</span>
                <span className="d-none d-sm-inline ms-1">Schedule</span>
              </button>
            </div>

            <div className="overflow-y-auto pe-1 flex-grow-1" style={{ minHeight: 0, paddingBottom: '16px' }}>
              {scheduleTab === 'history' ? (
                <div>
                  {loadingSchedule ? (
                    <div className="p-5 text-center text-dim fs-8">
                      Loading repayment history...
                    </div>
                  ) : repaymentsHistory.length === 0 ? (
                    <div className="p-5 text-center text-dim glass-card my-2">
                      <Receipt size={36} className="mb-2 text-dim opacity-50" />
                      <h6 className="fw-bold text-white mb-1">No Payments Logged Yet</h6>
                      <p className="fs-8 max-w-sm mx-auto mb-3">
                        When you log EMIs, prepayments or debt recoveries, each transaction will appear here with complete principal & interest breakdown and bank balance link.
                      </p>
                    </div>
                  ) : (
                    <div>
                      {/* Mobile Cards View (< 768px) */}
                      <div className="d-md-none d-flex flex-column gap-2 mb-2">
                        {repaymentsHistory.map(rep => (
                          <div
                            key={rep.id}
                            className="p-3 rounded-3 border border-white border-opacity-10"
                            style={{ background: 'rgba(255, 255, 255, 0.03)' }}
                          >
                            <div className="d-flex justify-content-between align-items-start mb-1.5">
                              <div>
                                <span className={`badge-soft mb-1 ${
                                  rep.repaymentType === 'Prepayment' ? 'badge-soft-success' :
                                  rep.repaymentType === 'Interest Only' ? 'badge-soft-warning' :
                                  rep.repaymentType === 'Payment Received' ? 'badge-soft-emerald' : 'badge-soft-info'
                                }`}>
                                  {rep.repaymentType}
                                </span>
                                <div className="text-dim fs-8">{formatDateIndian(rep.paymentDate)}</div>
                              </div>
                              <div className="text-end">
                                <div className="mono-font fw-bold fs-6 text-white">{formatINR(rep.totalPaid)}</div>
                                <div className="fs-9 text-dim">{rep.bankName || 'Cash in Hand'}</div>
                              </div>
                            </div>

                            <div className="d-flex flex-wrap align-items-center justify-content-between pt-2 border-top border-white border-opacity-10 mt-1 gap-2">
                              <div className="d-flex align-items-center gap-2 fs-9 mono-font">
                                <span className="text-success">Principal: {formatINR(rep.principalComponent || 0)}</span>
                                {Number(rep.interestComponent) > 0 && (
                                  <span className="text-warning">Interest: {formatINR(rep.interestComponent || 0)}</span>
                                )}
                              </div>
                              <div className="d-flex align-items-center gap-1.5 ms-auto flex-shrink-0">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-primary py-1 px-2.5 rounded-3 fs-8 d-flex align-items-center gap-1"
                                  onClick={() => openEditRepaymentModal(rep)}
                                >
                                  <Edit2 size={12} /> Edit
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-danger py-1 px-2.5 rounded-3 fs-8 d-flex align-items-center gap-1"
                                  onClick={() => handleDeleteRepayment(rep)}
                                >
                                  <Trash2 size={12} /> Delete
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Desktop Table View (>= 768px) */}
                      <div className="table-responsive d-none d-md-block" style={{ maxHeight: '420px' }}>
                        <table className="table table-dark table-hover table-sm mono-font fs-8 align-middle mb-0">
                          <thead>
                            <tr className="text-dim">
                              <th>Date</th>
                              <th>Type</th>
                              <th>Total Paid</th>
                              <th>Principal Component</th>
                              <th>Interest Component</th>
                              <th>Account / Channel</th>
                              <th>Notes</th>
                              <th className="text-end">Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {repaymentsHistory.map(rep => (
                              <tr key={rep.id}>
                                <td className="text-white fw-bold">{formatDateIndian(rep.paymentDate)}</td>
                                <td>
                                  <span className={`badge-soft ${
                                    rep.repaymentType === 'Prepayment' ? 'badge-soft-success' :
                                    rep.repaymentType === 'Interest Only' ? 'badge-soft-warning' :
                                    rep.repaymentType === 'Payment Received' ? 'badge-soft-emerald' : 'badge-soft-info'
                                  }`}>
                                    {rep.repaymentType}
                                  </span>
                                </td>
                                <td className="text-white fw-bold fs-7">{formatINR(rep.totalPaid)}</td>
                                <td className="text-success">{formatINR(rep.principalComponent || 0)}</td>
                                <td className="text-warning">{formatINR(rep.interestComponent || 0)}</td>
                                <td>
                                  <span className="text-light">{rep.bankName || 'Cash in Hand'}</span>
                                </td>
                                <td className="text-dim fs-9" style={{ maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {rep.notes || rep.receiptNumber || '—'}
                                </td>
                                <td className="text-end">
                                  <div className="d-inline-flex gap-1.5">
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-outline-primary py-1 px-2 rounded-2"
                                      title="Edit Repayment"
                                      onClick={() => openEditRepaymentModal(rep)}
                                    >
                                      <Edit2 size={12} />
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-outline-danger py-1 px-2 rounded-2"
                                      title="Delete Mistaken Repayment"
                                      onClick={() => handleDeleteRepayment(rep)}
                                    >
                                      <Trash2 size={12} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                amortizationResult ? (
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
                )
              )}
            </div>
          </>
        )}
      </MobileBottomSheet>

      {/* MODAL: Edit Repayment */}
      <MobileBottomSheet
        isOpen={activeModal === 'edit-repayment' && Boolean(selectedRepayment) && Boolean(selectedLoan)}
        onClose={() => setActiveModal('schedule')}
        desktopMaxWidth="520px"
        zIndex={9995}
      >
        {selectedRepayment && selectedLoan && (
          <>
            <div className="d-flex justify-content-between align-items-center mb-2 flex-shrink-0">
              <h6 className="modal-title fw-bold text-white mb-0">
                Edit Payment: {selectedLoan.loanName}
              </h6>
              <button
                type="button"
                className="btn btn-sm btn-link text-dim p-1"
                onClick={() => setActiveModal('schedule')}
              >
                <X size={20} />
              </button>
            </div>
            <p className="text-dim fs-8 mb-2 flex-shrink-0">
              Update payment amount, date, or bank channel. Loan outstanding and bank balances will automatically reconcile.
            </p>

            <form onSubmit={handleEditRepaymentSubmit} className="d-flex flex-column flex-grow-1 overflow-hidden" style={{ minHeight: 0 }}>
              <div className="overflow-y-auto pe-1 flex-grow-1 d-flex flex-column gap-2" style={{ minHeight: 0, paddingBottom: '16px' }}>
                <div className="ios-section-card">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Repayment Type</label>
                  <select
                    className="form-select form-control-custom"
                    value={editRepayType}
                    onChange={e => setEditRepayType(e.target.value)}
                  >
                    <option value="Monthly EMI">Monthly EMI (Regular)</option>
                    <option value="Prepayment">Prepayment / Lump Sum</option>
                    <option value="Interest Only">Interest Only</option>
                    <option value="Payment Received">Payment Received</option>
                  </select>
                </div>

                <div className="ios-section-card">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Payment Amount (₹) *</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    pattern="[0-9]*\.?[0-9]*"
                    className="form-control form-control-custom mono-font fs-4 text-white"
                    value={editRepayAmount}
                    onChange={e => {
                      const val = e.target.value;
                      if (val === '' || /^\d*\.?\d*$/.test(val)) setEditRepayAmount(val);
                    }}
                    required
                  />
                </div>

                <div className="ios-section-card">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Payment Date</label>
                  <input
                    type="date"
                    className="ios-date-picker"
                    value={editRepayDate}
                    onChange={e => setEditRepayDate(e.target.value)}
                    required
                  />
                </div>

                {/* Account selector */}
                <div className="ios-section-card">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Account Used</label>
                  <select
                    className="form-select form-control-custom"
                    value={editRepayBankId || ''}
                    onChange={e => setEditRepayBankId(e.target.value ? parseInt(e.target.value, 10) : undefined)}
                  >
                    <option value="">None / Cash in Hand</option>
                    {(bankAccounts || []).map(b => (
                      <option key={b.id} value={b.id}>
                        {b.bankName} (Bal: {formatINR(b.currentBalance)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-2 border-top border-white border-opacity-10 mt-auto flex-shrink-0 pb-safe">
                <div className="d-flex gap-2">
                  <button
                    type="button"
                    className="btn btn-outline-secondary flex-1 py-2.5 rounded-4 fs-7"
                    onClick={() => setActiveModal('schedule')}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary flex-2 py-2.5 rounded-4 fw-bold fs-7"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? 'Saving...' : 'Save Changes & Reconcile'}
                  </button>
                </div>
              </div>
            </form>
          </>
        )}
      </MobileBottomSheet>

      {/* MODAL: Edit Loan Details */}
      <MobileBottomSheet
        isOpen={activeModal === 'edit-loan' && Boolean(selectedLoan)}
        onClose={() => setActiveModal(null)}
        desktopMaxWidth="560px"
      >
        {selectedLoan && (
          <>
            <div className="d-flex justify-content-between align-items-center mb-2 flex-shrink-0">
              <h6 className="modal-title fw-bold text-white mb-0">
                Edit Loan: {selectedLoan.loanName}
              </h6>
              <button
                type="button"
                className="btn btn-sm btn-link text-dim p-1"
                onClick={() => setActiveModal(null)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleEditLoanSubmit} className="d-flex flex-column flex-grow-1 overflow-hidden" style={{ minHeight: 0 }}>
              <div className="overflow-y-auto pe-1 flex-grow-1 d-flex flex-column gap-2" style={{ minHeight: 0, paddingBottom: '16px' }}>
                <div className="ios-section-card">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Loan / Facility Name *</label>
                  <input
                    type="text"
                    className="form-control form-control-custom text-white"
                    value={editLoanName}
                    onChange={e => setEditLoanName(e.target.value)}
                    required
                  />
                </div>

                <div className="ios-section-card">
                  <div className="row g-2">
                    <div className="col-12 col-sm-6">
                      <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Original Principal (₹) *</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        pattern="[0-9]*\.?[0-9]*"
                        className="form-control form-control-custom mono-font text-white"
                        value={editLoanPrincipal}
                        onChange={e => setEditLoanPrincipal(e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-12 col-sm-6">
                      <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Current Outstanding (₹) *</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        pattern="[0-9]*\.?[0-9]*"
                        className="form-control form-control-custom mono-font text-white"
                        value={editLoanOutstanding}
                        onChange={e => setEditLoanOutstanding(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="ios-section-card">
                  <div className="row g-2">
                    <div className="col-12 col-sm-6">
                      <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Monthly EMI (₹)</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        pattern="[0-9]*\.?[0-9]*"
                        className="form-control form-control-custom mono-font text-white"
                        value={editLoanEmi}
                        onChange={e => setEditLoanEmi(e.target.value)}
                      />
                    </div>
                    <div className="col-12 col-sm-6">
                      <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Interest Rate (% P.A.)</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        pattern="[0-9]*\.?[0-9]*"
                        className="form-control form-control-custom mono-font text-white"
                        value={editLoanRate}
                        onChange={e => setEditLoanRate(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                <div className="ios-section-card">
                  <div className="row g-2">
                    <div className="col-12 col-sm-6">
                      <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Auto-Debit Day of Month</label>
                      <input
                        type="number"
                        min="1"
                        max="31"
                        className="form-control form-control-custom mono-font text-white"
                        value={editLoanEmiDay}
                        onChange={e => setEditLoanEmiDay(e.target.value)}
                      />
                    </div>
                    <div className="col-12 col-sm-6">
                      <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Due Date (Optional)</label>
                      <input
                        type="date"
                        className="ios-date-picker"
                        value={editLoanDueDate}
                        onChange={e => setEditLoanDueDate(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                {selectedLoan.direction === 'LENT' && (
                  <div className="ios-section-card">
                    <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Borrower Contact / Name</label>
                    <input
                      type="text"
                      className="form-control form-control-custom text-white"
                      value={editLoanBorrower}
                      onChange={e => setEditLoanBorrower(e.target.value)}
                    />
                  </div>
                )}
              </div>

              <div className="pt-2 border-top border-white border-opacity-10 mt-auto flex-shrink-0 pb-safe">
                <div className="d-flex gap-2">
                  <button
                    type="button"
                    className="btn btn-outline-secondary flex-1 py-2.5 rounded-4 fs-7"
                    onClick={() => setActiveModal(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary flex-2 py-2.5 rounded-4 fw-bold fs-7"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </div>
            </form>
          </>
        )}
      </MobileBottomSheet>

      {/* Closed & Paid-Off Loans Separate Details Bottom Sheet */}
      <MobileBottomSheet
        isOpen={Boolean(closedModalType)}
        onClose={() => setClosedModalType(null)}
        desktopMaxWidth="640px"
      >
        {closedModalType && (() => {
          const closedList = closedModalType === 'LENT' ? closedLentLoans : closedBorrowedLoans;
          return (
            <>
              <div className="d-flex justify-content-between align-items-center mb-3 flex-shrink-0">
                <div className="d-flex align-items-center gap-2">
                  <div
                    className="d-flex align-items-center justify-content-center text-white rounded-4 shadow-sm"
                    style={{
                      width: '38px',
                      height: '38px',
                      background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
                    }}
                  >
                    <Award size={20} />
                  </div>
                  <div>
                    <h6 className="text-white fw-bold mb-0">
                      {closedModalType === 'LENT' ? 'Settled Lent Loans' : 'Closed & Paid-Off Loans'} ({closedList.length})
                    </h6>
                    <span className="text-dim fs-8">100% completed facilities stored separately</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-link text-dim p-1"
                  onClick={() => setClosedModalType(null)}
                >
                  <X size={20} />
                </button>
              </div>

              <div className="overflow-y-auto pe-1 flex-grow-1 d-flex flex-column gap-2.5" style={{ minHeight: 0, paddingBottom: '16px' }}>
                {closedList.length === 0 ? (
                  <div className="p-4 text-center text-dim fs-8">
                    No closed loans to display.
                  </div>
                ) : (
                  closedList.map(loan => (
                    <div
                      key={loan.id}
                      className="p-3 rounded-3 border border-success border-opacity-25"
                      style={{ backgroundColor: 'var(--ios-surface-subtle, #1E293B)' }}
                    >
                      <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                        <div>
                          <div className="d-flex align-items-center gap-1.5 flex-wrap mb-1">
                            <span className="badge-soft badge-soft-info">{loan.loanType}</span>
                            <span className="badge-soft badge-soft-success py-0 px-2" style={{ fontSize: '9px' }}>
                              {closedModalType === 'LENT' ? '✅ Fully Recovered' : '🏆 Fully Paid Off'}
                            </span>
                          </div>
                          <h6 className="fw-bold text-white mb-0 fs-6">{loan.loanName}</h6>
                          {loan.borrowerName && (
                            <span className="text-dim fs-8">Borrower: {loan.borrowerName}</span>
                          )}
                        </div>
                        <span className="badge-soft badge-soft-success mono-font fs-8">100% Cleared</span>
                      </div>

                      <div className="d-flex justify-content-between align-items-center fs-8 text-dim mb-2.5 pt-2 border-top border-white border-opacity-10">
                        <div>
                          <span>Original: <strong className="text-white mono-font">{formatINR(loan.originalPrincipal)}</strong></span>
                        </div>
                        <div>
                          <span>Repaid: <strong className="text-success mono-font">{formatINR(loan.totalPaidSoFar || loan.originalPrincipal)}</strong></span>
                        </div>
                      </div>

                      <div className="d-flex align-items-center gap-1.5">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-info flex-fill py-1.5 d-flex align-items-center justify-content-center gap-1 fs-8 fw-semibold"
                          onClick={() => {
                            setClosedModalType(null);
                            openScheduleModal(loan);
                          }}
                        >
                          <History size={13} />
                          <span>Repayment History</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary py-1.5 px-2.5 d-flex align-items-center justify-content-center"
                          title="Edit Loan Details"
                          onClick={() => {
                            setClosedModalType(null);
                            openEditLoanModal(loan);
                          }}
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger py-1.5 px-2.5 d-flex align-items-center justify-content-center"
                          title="Delete Record"
                          onClick={() => {
                            setClosedModalType(null);
                            handleDeleteLoan(loan);
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          );
        })()}
      </MobileBottomSheet>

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
        initialDirection={directionTab === 'LENT' ? 'LENT' : 'BORROWED'}
        bankAccounts={bankAccounts}
        loanCategories={loanCategories}
        onOpenCategoryManager={onOpenCategoryManager}
      />

      {/* Delete Loan Confirmation */}
      {loanToDelete && (
        <DeleteConfirmModal
          isOpen={Boolean(loanToDelete)}
          onClose={() => setLoanToDelete(null)}
          onConfirm={confirmDeleteLoan}
          title={`Delete ${loanToDelete.direction === 'LENT' ? 'Lent Record' : 'Loan'}`}
          description={`Permanently remove "${loanToDelete.loanName}" from your records? This will delete the loan and associated repayment history.`}
          details={[
            { label: 'Name', value: loanToDelete.loanName },
            { label: 'Outstanding', value: formatINR(loanToDelete.currentOutstanding), isAmount: true },
            { label: 'Original Principal', value: formatINR(loanToDelete.originalPrincipal) },
            { label: 'Type', value: loanToDelete.loanType || 'Loan' }
          ]}
          isDeleting={isDeletingRecord}
        />
      )}

      {/* Delete Repayment Confirmation */}
      {repaymentToDelete && (
        <DeleteConfirmModal
          isOpen={Boolean(repaymentToDelete)}
          onClose={() => setRepaymentToDelete(null)}
          onConfirm={confirmDeleteRepayment}
          title="Delete Payment Record"
          description={`Delete this payment of ${formatINR(repaymentToDelete.totalPaid)}? This will restore the loan outstanding balance and reverse account entries.`}
          details={[
            { label: 'Loan', value: repaymentToDelete.loanName || 'Loan' },
            { label: 'Amount Paid', value: formatINR(repaymentToDelete.totalPaid), isAmount: true },
            { label: 'Payment Date', value: formatDateIndian(repaymentToDelete.paymentDate) },
            { label: 'Account', value: repaymentToDelete.bankName || 'Bank/Cash' }
          ]}
          isDeleting={isDeletingRecord}
        />
      )}
    </div>
  );
};
