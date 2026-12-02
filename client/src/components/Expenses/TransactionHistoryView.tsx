import React, { useState, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../../services/api';
import {
  Expense,
  ExpenseCategory,
  PaymentMethod,
  BankAccount,
  TargetMetrics,
  formatINR,
  formatDateIndian,
  isDebtRepaymentExpense
} from '@expense-tracker/shared';
import 'chart.js/auto';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import { Chart, Bar, Doughnut, Line } from 'react-chartjs-2';
import {
  Search,
  Filter,
  FileSpreadsheet,
  FileText,
  Download,
  Trash2,
  Calendar,
  CreditCard,
  Tag,
  ArrowUpDown,
  Pencil,
  BarChart3,
  PieChart,
  TrendingDown,
  TrendingUp,
  Sparkles,
  Zap,
  ArrowRight,
  ArrowUpRight,
  Layers,
  Landmark,
  Wallet,
  Clock,
  ListFilter,
  Eye,
  SlidersHorizontal,
  RotateCcw,
  Compass,
  Check,
  X
} from 'lucide-react';
import { SemanticTheme } from '../../theme/tokens';
import { exportToCSV, exportToExcel, exportToPDF } from '../../services/exportService';
import { useSheetDismiss } from '../../hooks/useSheetDismiss';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

interface Props {
  expenses: Expense[];
  categories: ExpenseCategory[];
  paymentMethods: PaymentMethod[];
  bankAccounts?: BankAccount[];
  metrics?: TargetMetrics;
  isPrivacyMode?: boolean;
  onDelete: (id: number) => Promise<void>;
  onEdit?: (expense: Expense) => void;
  onRefresh: () => void;
  theme?: SemanticTheme;
  themeMode?: string;
}

const CATEGORY_COLORS = [
  '#10b981', // Emerald
  '#38bdf8', // Sky Blue
  '#818cf8', // Indigo
  '#f59e0b', // Amber
  '#f43f5e', // Rose
  '#a855f7', // Purple
  '#06b6d4', // Cyan
  '#ec4899', // Pink
  '#84cc16', // Lime
  '#64748b'  // Slate
];

function getCategoryTint(categoryName?: string, isDebt?: boolean): { bg: string; color: string } {
  if (isDebt) return { bg: 'rgba(139, 92, 246, 0.2)', color: '#C4B5FD' };
  const n = (categoryName || '').toLowerCase();
  if (n.includes('food') || n.includes('tea') || n.includes('coffee')) return { bg: 'rgba(245, 158, 11, 0.18)', color: '#FBBF24' };
  if (n.includes('petrol') || n.includes('travel') || n.includes('fuel')) return { bg: 'rgba(56, 189, 248, 0.18)', color: '#38BDF8' };
  if (n.includes('shop') || n.includes('entertain')) return { bg: 'rgba(236, 72, 153, 0.18)', color: '#F472B6' };
  if (n.includes('med') || n.includes('health')) return { bg: 'rgba(244, 63, 94, 0.18)', color: '#FB7185' };
  if (n.includes('home') || n.includes('family') || n.includes('rent')) return { bg: 'rgba(16, 185, 129, 0.18)', color: '#34D399' };
  return { bg: 'rgba(99, 102, 241, 0.16)', color: '#818CF8' };
}

interface SwipeRowProps {
  exp: Expense;
  isDebt: boolean;
  isDuplicate: boolean;
  formattedAmount: string;
  onEdit?: (exp: Expense) => void;
  onDelete: (exp: Expense) => void;
  onQuickCat: (exp: Expense) => void;
}

const SwipeableMobileExpenseCard: React.FC<SwipeRowProps> = ({
  exp,
  isDebt,
  isDuplicate,
  formattedAmount,
  onEdit,
  onDelete,
  onQuickCat
}) => {
  const [offsetX, setOffsetX] = useState(0);
  const [swiping, setSwiping] = useState(false);
  const startXRef = useRef<number | null>(null);
  const startYRef = useRef<number | null>(null);
  const isHorizontalRef = useRef<boolean | null>(null);

  const avatarText = exp.categoryIcon || (exp.categoryName ? exp.categoryName.slice(0, 2).toUpperCase() : 'EX');
  const tint = getCategoryTint(exp.categoryName, isDebt);

  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    startXRef.current = e.touches[0].clientX;
    startYRef.current = e.touches[0].clientY;
    isHorizontalRef.current = null;
    setSwiping(true);
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (startXRef.current === null || startYRef.current === null) return;
    const dx = e.touches[0].clientX - startXRef.current;
    const dy = e.touches[0].clientY - startYRef.current;
    if (isHorizontalRef.current === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
      isHorizontalRef.current = Math.abs(dx) > Math.abs(dy);
    }
    if (isHorizontalRef.current) {
      const clamped = Math.max(-110, Math.min(110, dx));
      setOffsetX(clamped);
    }
  };

  const onTouchEnd = () => {
    setSwiping(false);
    if (offsetX <= -78) {
      setOffsetX(0);
      onDelete(exp);
    } else if (offsetX >= 78) {
      setOffsetX(0);
      if (onEdit) onEdit(exp);
    } else {
      setOffsetX(0);
    }
    startXRef.current = null;
    startYRef.current = null;
    isHorizontalRef.current = null;
  };

  return (
    <div className="position-relative overflow-hidden rounded-3">
      {/* Revealed Swipe Action Background */}
      <div
        className="position-absolute top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-between px-3 rounded-3"
        style={{
          background:
            offsetX < 0
              ? 'linear-gradient(90deg, rgba(244,63,94,0.15) 0%, rgba(244,63,94,0.85) 100%)'
              : offsetX > 0
              ? 'linear-gradient(90deg, rgba(14,165,233,0.85) 0%, rgba(14,165,233,0.15) 100%)'
              : 'transparent',
          pointerEvents: 'none'
        }}
      >
        <span className="text-white fs-8 fw-bold d-flex align-items-center gap-1" style={{ opacity: offsetX > 24 ? 1 : 0 }}>
          <Pencil size={14} /> Edit
        </span>
        <span className="text-white fs-8 fw-bold d-flex align-items-center gap-1" style={{ opacity: offsetX < -24 ? 1 : 0 }}>
          Delete <Trash2 size={14} />
        </span>
      </div>

      {/* Foreground Card */}
      <div
        className="p-3 rounded-3 border d-flex align-items-center justify-content-between cursor-pointer position-relative"
        style={{
          backgroundColor: 'var(--ios-surface-card, #111827)',
          borderColor: 'var(--ios-border-hairline, #1F2937)',
          transform: `translateX(${offsetX}px)`,
          transition: swiping ? 'none' : 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)'
        }}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onClick={() => {
          if (Math.abs(offsetX) < 5 && onEdit) onEdit(exp);
        }}
      >
        <div className="d-flex align-items-center gap-2.5 min-w-0">
          <div
            className="rounded-full d-flex align-items-center justify-content-center fs-7 fw-bold flex-shrink-0 cursor-pointer"
            style={{
              width: '38px',
              height: '38px',
              backgroundColor: tint.bg,
              color: tint.color
            }}
            onClick={(e) => {
              e.stopPropagation();
              onQuickCat(exp);
            }}
            title="Tap to change category"
          >
            {avatarText}
          </div>
          <div className="min-w-0">
            <div className="d-flex align-items-center gap-1.5">
              <span className="fs-8 fw-bold text-truncate" style={{ color: 'var(--ios-text-primary, #F8FAFC)' }}>
                {exp.description || exp.categoryName}
              </span>
              {isDebt && (
                <span
                  className="px-1.5 py-0 fs-9 rounded-pill fw-bold text-nowrap"
                  style={{
                    backgroundColor: 'rgba(139, 92, 246, 0.22)',
                    color: '#C4B5FD',
                    border: '1px solid rgba(139, 92, 246, 0.4)'
                  }}
                >
                  🏦 Debt/EMI
                </span>
              )}
              {isDuplicate && (
                <span className="badge-soft badge-soft-danger px-1.5 py-0 fs-9 rounded-pill fw-bold text-nowrap">
                  ⚠️ Duplicate
                </span>
              )}
            </div>
            <div className="fs-9 text-dim text-truncate">
              {exp.categoryName} • {exp.paymentMethodName || 'UPI'}
              {exp.bankName ? ` • ${exp.bankName}` : ''}
            </div>
          </div>
        </div>

        <div className="d-flex align-items-center gap-2 flex-shrink-0 ms-2">
          <span
            className="fs-8 fw-bold"
            style={{
              color: isDebt ? '#C4B5FD' : 'var(--ios-status-danger, #F43F5E)',
              fontVariantNumeric: 'tabular-nums'
            }}
          >
            -{formattedAmount}
          </span>
          <div
            className="d-flex align-items-center gap-1"
            onTouchStart={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            {onEdit && (
              <button
                type="button"
                aria-label="Edit transaction"
                title="Edit transaction"
                className="btn btn-sm p-1 d-flex align-items-center justify-content-center rounded-2 border-0"
                style={{
                  width: '28px',
                  height: '28px',
                  backgroundColor: 'rgba(14, 165, 233, 0.12)',
                  color: '#38BDF8'
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(exp);
                }}
              >
                <Pencil size={13} />
              </button>
            )}
            <button
              type="button"
              aria-label="Delete transaction"
              title="Delete transaction"
              className="btn btn-sm p-1 d-flex align-items-center justify-content-center rounded-2 border-0"
              style={{
                width: '28px',
                height: '28px',
                backgroundColor: 'rgba(244, 63, 94, 0.14)',
                color: '#FB7185'
              }}
              onClick={(e) => {
                e.stopPropagation();
                onDelete(exp);
              }}
            >
              <Trash2 size={13} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const TransactionHistoryView: React.FC<Props> = ({
  expenses,
  categories,
  paymentMethods,
  bankAccounts = [],
  metrics,
  isPrivacyMode = false,
  onDelete,
  onEdit,
  onRefresh,
  theme,
  themeMode = 'phonepe'
}) => {
  // Privacy Mode Formatter (Masks balances with '₹••••••' when enabled)
  const formatAmount = (val: number | string) => (isPrivacyMode ? '₹••••••' : formatINR(val));

  // Relative Date Badge Helper ('Today', 'Yesterday', etc.)
  const getRelativeDateHeader = (dateStr: string) => {
    if (!dateStr) return { badge: null, label: '' };
    const now = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

    const yest = new Date(now);
    yest.setDate(now.getDate() - 1);
    const yestStr = `${yest.getFullYear()}-${pad(yest.getMonth() + 1)}-${pad(yest.getDate())}`;

    if (dateStr === todayStr) {
      return { badge: 'Today', label: formatDateIndian(dateStr), color: '#10B981' };
    }
    if (dateStr === yestStr) {
      return { badge: 'Yesterday', label: formatDateIndian(dateStr), color: '#6366F1' };
    }
    return { badge: null, label: formatDateIndian(dateStr), color: undefined };
  };

  // Filter & Search states
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>('all');
  const [selectedBank, setSelectedBank] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [minAmount, setMinAmount] = useState<number>(0);
  const [sortBy, setSortBy] = useState<'date' | 'amount'>('date');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [activePreset, setActivePreset] = useState<string>('all');
  const [recordNatureFilter, setRecordNatureFilter] = useState<'all' | 'daily' | 'debt'>('all');

  // UI View toggles (default to crisp Transactions list on mobile, hybrid on desktop)
  const [viewMode, setViewMode] = useState<'hybrid' | 'charts' | 'ledger'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'ledger' : 'hybrid'
  );
  const [groupByDate, setGroupByDate] = useState<boolean>(true);
  const [velocityPeriod, setVelocityPeriod] = useState<'daily' | 'weekly'>('daily');
  const [dailyChartType, setDailyChartType] = useState<'combo' | 'line' | 'bar'>('combo');
  const [quickCategoryExpense, setQuickCategoryExpense] = useState<Expense | null>(null);

  // Mobile Filter Bottom Sheet Drawer & Draft Filter States
  const [isFilterMenuOpen, setIsFilterMenuOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const filterSheetDismiss = useSheetDismiss(isFilterMenuOpen, () => setIsFilterMenuOpen(false));
  const quickCatSheetDismiss = useSheetDismiss(Boolean(quickCategoryExpense), () => setQuickCategoryExpense(null));
  const [draftCat, setDraftCat] = useState<string>('all');
  const [draftPaymentMethod, setDraftPaymentMethod] = useState<string>('all');
  const [draftBank, setDraftBank] = useState<string>('all');
  const [draftStartDate, setDraftStartDate] = useState<string>('');
  const [draftEndDate, setDraftEndDate] = useState<string>('');
  const [draftMinAmount, setDraftMinAmount] = useState<number>(0);
  const [draftSortBy, setDraftSortBy] = useState<'date' | 'amount'>('date');
  const [draftSortOrder, setDraftSortOrder] = useState<'desc' | 'asc'>('desc');
  const [draftPreset, setDraftPreset] = useState<string>('all');
  const [draftRecordNature, setDraftRecordNature] = useState<'all' | 'daily' | 'debt'>('all');

  // 5-Second Undo on Delete state
  const [deletedExpenseBackup, setDeletedExpenseBackup] = useState<Expense | null>(null);
  const [undoToastVisible, setUndoToastVisible] = useState(false);
  const undoTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleDeleteWithUndo = (exp: Expense) => {
    if (undoTimeoutRef.current) clearTimeout(undoTimeoutRef.current);
    setDeletedExpenseBackup(exp);
    setUndoToastVisible(true);
    onDelete(exp.id);

    undoTimeoutRef.current = setTimeout(() => {
      setUndoToastVisible(false);
      setDeletedExpenseBackup(null);
    }, 5000);
  };

  const handleRestoreExpense = async () => {
    if (!deletedExpenseBackup) return;
    try {
      await api.createExpense({
        amount: Number(deletedExpenseBackup.amount),
        categoryId: deletedExpenseBackup.categoryId,
        paymentMethodId: deletedExpenseBackup.paymentMethodId,
        bankAccountId: deletedExpenseBackup.bankAccountId,
        expenseDate: deletedExpenseBackup.expenseDate,
        description: deletedExpenseBackup.description
      });
      setUndoToastVisible(false);
      setDeletedExpenseBackup(null);
      if (onRefresh) onRefresh();
    } catch (err: any) {
      console.warn('Could not restore expense:', err.message);
    }
  };

  // Quick Preset & Date Jumper Handlers
  const applyPreset = (preset: 'all' | 'today' | 'yesterday' | 'weekend' | '7days' | 'thisMonth' | 'salaryCycle' | 'highTicket') => {
    setActivePreset(preset as any);
    const today = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    const todayStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

    if (preset === 'all') {
      setStartDate('');
      setEndDate('');
      setSelectedCat('all');
      setSelectedPaymentMethod('all');
      setSelectedBank('all');
      setSearch('');
      setMinAmount(0);
      setRecordNatureFilter('all');
    } else if (preset === 'today') {
      setStartDate(todayStr);
      setEndDate(todayStr);
      setMinAmount(0);
    } else if (preset === 'yesterday') {
      const yest = new Date();
      yest.setDate(yest.getDate() - 1);
      const yestStr = `${yest.getFullYear()}-${pad(yest.getMonth() + 1)}-${pad(yest.getDate())}`;
      setStartDate(yestStr);
      setEndDate(yestStr);
      setMinAmount(0);
    } else if (preset === 'weekend') {
      const now = new Date();
      const day = now.getDay();
      const diffToSat = (day === 0 ? -1 : 6 - day) - 7 * (day < 6 ? 1 : 0);
      const sat = new Date(now); sat.setDate(now.getDate() + diffToSat);
      const sun = new Date(sat); sun.setDate(sat.getDate() + 1);
      setStartDate(`${sat.getFullYear()}-${pad(sat.getMonth() + 1)}-${pad(sat.getDate())}`);
      setEndDate(`${sun.getFullYear()}-${pad(sun.getMonth() + 1)}-${pad(sun.getDate())}`);
      setMinAmount(0);
    } else if (preset === '7days') {
      const d7 = new Date();
      d7.setDate(d7.getDate() - 7);
      const d7Str = `${d7.getFullYear()}-${pad(d7.getMonth() + 1)}-${pad(d7.getDate())}`;
      setStartDate(d7Str);
      setEndDate(todayStr);
      setMinAmount(0);
    } else if (preset === 'thisMonth') {
      const mStart = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-01`;
      setStartDate(mStart);
      setEndDate(todayStr);
      setMinAmount(0);
    } else if (preset === 'salaryCycle') {
      const sDay = metrics?.salaryDay || 1;
      const cycleStart = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(sDay)}`;
      setStartDate(cycleStart);
      setEndDate(todayStr);
      setMinAmount(0);
    } else if (preset === 'highTicket') {
      setStartDate('');
      setEndDate('');
      setMinAmount(500);
    }
  };

  // Reset all filters
  const resetFilters = () => {
    applyPreset('all');
  };

  // Compute preset dates for draft menu
  const applyDraftPreset = (preset: 'all' | 'today' | 'yesterday' | 'weekend' | '7days' | 'thisMonth' | 'salaryCycle' | 'highTicket') => {
    setDraftPreset(preset);
    const today = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    const todayStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

    if (preset === 'all') {
      setDraftStartDate('');
      setDraftEndDate('');
      setDraftCat('all');
      setDraftPaymentMethod('all');
      setDraftBank('all');
      setDraftMinAmount(0);
      setDraftRecordNature('all');
    } else if (preset === 'today') {
      setDraftStartDate(todayStr);
      setDraftEndDate(todayStr);
      setDraftMinAmount(0);
    } else if (preset === 'yesterday') {
      const yest = new Date();
      yest.setDate(yest.getDate() - 1);
      const yestStr = `${yest.getFullYear()}-${pad(yest.getMonth() + 1)}-${pad(yest.getDate())}`;
      setDraftStartDate(yestStr);
      setDraftEndDate(yestStr);
      setDraftMinAmount(0);
    } else if (preset === 'weekend') {
      const now = new Date();
      const day = now.getDay();
      const diffToSat = (day === 0 ? -1 : 6 - day) - 7 * (day < 6 ? 1 : 0);
      const sat = new Date(now); sat.setDate(now.getDate() + diffToSat);
      const sun = new Date(sat); sun.setDate(sat.getDate() + 1);
      setDraftStartDate(`${sat.getFullYear()}-${pad(sat.getMonth() + 1)}-${pad(sat.getDate())}`);
      setDraftEndDate(`${sun.getFullYear()}-${pad(sun.getMonth() + 1)}-${pad(sun.getDate())}`);
      setDraftMinAmount(0);
    } else if (preset === '7days') {
      const d7 = new Date();
      d7.setDate(d7.getDate() - 7);
      setDraftStartDate(`${d7.getFullYear()}-${pad(d7.getMonth() + 1)}-${pad(d7.getDate())}`);
      setDraftEndDate(todayStr);
      setDraftMinAmount(0);
    } else if (preset === 'thisMonth') {
      setDraftStartDate(`${today.getFullYear()}-${pad(today.getMonth() + 1)}-01`);
      setDraftEndDate(todayStr);
      setDraftMinAmount(0);
    } else if (preset === 'salaryCycle') {
      const sDay = metrics?.salaryDay || 1;
      setDraftStartDate(`${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(sDay)}`);
      setDraftEndDate(todayStr);
      setDraftMinAmount(0);
    } else if (preset === 'highTicket') {
      setDraftStartDate('');
      setDraftEndDate('');
      setDraftMinAmount(500);
    }
  };

  const openFilterMenu = () => {
    setDraftCat(selectedCat);
    setDraftPaymentMethod(selectedPaymentMethod);
    setDraftBank(selectedBank);
    setDraftStartDate(startDate);
    setDraftEndDate(endDate);
    setDraftMinAmount(minAmount);
    setDraftSortBy(sortBy);
    setDraftSortOrder(sortOrder);
    setDraftPreset(activePreset);
    setDraftRecordNature(recordNatureFilter);
    setIsFilterMenuOpen(true);
  };

  const handleApplyFilterMenu = () => {
    setSelectedCat(draftCat);
    setSelectedPaymentMethod(draftPaymentMethod);
    setSelectedBank(draftBank);
    setStartDate(draftStartDate);
    setEndDate(draftEndDate);
    setMinAmount(draftMinAmount);
    setSortBy(draftSortBy);
    setSortOrder(draftSortOrder);
    setActivePreset(draftPreset);
    setRecordNatureFilter(draftRecordNature);
    setIsFilterMenuOpen(false);
  };

  const handleClearDraftFilters = () => {
    setDraftCat('all');
    setDraftPaymentMethod('all');
    setDraftBank('all');
    setDraftStartDate('');
    setDraftEndDate('');
    setDraftMinAmount(0);
    setDraftSortBy('date');
    setDraftSortOrder('desc');
    setDraftPreset('all');
    setDraftRecordNature('all');
    // Also clear active filters immediately for crisp mobile UX
    setSelectedCat('all');
    setSelectedPaymentMethod('all');
    setSelectedBank('all');
    setStartDate('');
    setEndDate('');
    setMinAmount(0);
    setSortBy('date');
    setSortOrder('desc');
    setActivePreset('all');
    setRecordNatureFilter('all');
    setSearch('');
  };

  // Count active non-default filters (excluding search bar)
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (recordNatureFilter !== 'all') count++;
    if (selectedCat !== 'all') count++;
    if (selectedPaymentMethod !== 'all') count++;
    if (selectedBank !== 'all') count++;
    if (startDate || endDate) count++;
    if (minAmount > 0) count++;
    if (sortBy !== 'date' || sortOrder !== 'desc') count++;
    return count;
  }, [recordNatureFilter, selectedCat, selectedPaymentMethod, selectedBank, startDate, endDate, minAmount, sortBy, sortOrder]);

  // Category Lookup so debt-repayment toggles update ledger classification immediately
  const categoryLookupMap = useMemo(() => {
    const map = new Map<number, ExpenseCategory>();
    categories.forEach(c => map.set(c.id, c));
    return map;
  }, [categories]);

  const isDebtRecord = (exp: Expense) => {
    const catObj = categoryLookupMap.get(exp.categoryId);
    if (catObj) return isDebtRepaymentExpense(catObj);
    return isDebtRepaymentExpense(exp);
  };

  // Filtered and sorted expenses
  const filteredExpenses = useMemo(() => {
    return expenses
      .filter(e => {
        if (!e.isActive) return false;
        const expIsDebt = isDebtRecord(e);
        if (recordNatureFilter === 'daily' && expIsDebt) return false;
        if (recordNatureFilter === 'debt' && !expIsDebt) return false;
        if (selectedCat !== 'all' && e.categoryId !== parseInt(selectedCat, 10)) return false;
        if (selectedPaymentMethod !== 'all' && e.paymentMethodId !== parseInt(selectedPaymentMethod, 10)) return false;
        if (selectedBank !== 'all') {
          const bName = e.bankName || '';
          if (bName.toLowerCase() !== selectedBank.toLowerCase()) return false;
        }
        if (startDate && e.expenseDate < startDate) return false;
        if (endDate && e.expenseDate > endDate) return false;
        if (minAmount > 0 && Number(e.amount) < minAmount) return false;
        if (search) {
          const s = search.toLowerCase().trim();
          let amountMatched = false;
          if (s.startsWith('>')) {
            const min = parseFloat(s.slice(1).trim());
            if (!isNaN(min)) amountMatched = Number(e.amount) >= min;
          } else if (s.startsWith('<')) {
            const max = parseFloat(s.slice(1).trim());
            if (!isNaN(max)) amountMatched = Number(e.amount) <= max;
          } else if (s.includes('-') && /^\d+\s*-\s*\d+$/.test(s)) {
            const [min, max] = s.split('-').map(x => parseFloat(x.trim()));
            if (!isNaN(min) && !isNaN(max)) amountMatched = Number(e.amount) >= min && Number(e.amount) <= max;
          }

          const descMatch = (e.description || '').toLowerCase().includes(s);
          const catMatch = (e.categoryName || '').toLowerCase().includes(s);
          const bankMatch = (e.bankName || '').toLowerCase().includes(s);
          if (!descMatch && !catMatch && !bankMatch && !amountMatched) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'date') {
          return sortOrder === 'desc'
            ? b.expenseDate.localeCompare(a.expenseDate)
            : a.expenseDate.localeCompare(b.expenseDate);
        } else {
          return sortOrder === 'desc' ? b.amount - a.amount : a.amount - b.amount;
        }
      });
  }, [
    expenses,
    selectedCat,
    selectedPaymentMethod,
    selectedBank,
    startDate,
    endDate,
    minAmount,
    search,
    sortBy,
    sortOrder,
    recordNatureFilter,
    categoryLookupMap
  ]);

  // Live match count inside draft filter sheet before tapping Apply
  const draftMatchingCount = useMemo(() => {
    return expenses.filter(e => {
      if (!e.isActive) return false;
      const expIsDebt = isDebtRecord(e);
      if (draftRecordNature === 'daily' && expIsDebt) return false;
      if (draftRecordNature === 'debt' && !expIsDebt) return false;
      if (draftCat !== 'all' && e.categoryId !== parseInt(draftCat, 10)) return false;
      if (draftPaymentMethod !== 'all' && e.paymentMethodId !== parseInt(draftPaymentMethod, 10)) return false;
      if (draftBank !== 'all' && (e.bankName || '').toLowerCase() !== draftBank.toLowerCase()) return false;
      if (draftStartDate && e.expenseDate < draftStartDate) return false;
      if (draftEndDate && e.expenseDate > draftEndDate) return false;
      if (draftMinAmount > 0 && Number(e.amount) < draftMinAmount) return false;
      if (search) {
        const s = search.toLowerCase().trim();
        let amountMatched = false;
        if (s.startsWith('>')) {
          const min = parseFloat(s.slice(1).trim());
          if (!isNaN(min)) amountMatched = Number(e.amount) >= min;
        } else if (s.startsWith('<')) {
          const max = parseFloat(s.slice(1).trim());
          if (!isNaN(max)) amountMatched = Number(e.amount) <= max;
        } else if (s.includes('-') && /^\d+\s*-\s*\d+$/.test(s)) {
          const [min, max] = s.split('-').map(x => parseFloat(x.trim()));
          if (!isNaN(min) && !isNaN(max)) amountMatched = Number(e.amount) >= min && Number(e.amount) <= max;
        }
        const descMatch = (e.description || '').toLowerCase().includes(s);
        const catMatch = (e.categoryName || '').toLowerCase().includes(s);
        const bankMatch = (e.bankName || '').toLowerCase().includes(s);
        if (!descMatch && !catMatch && !bankMatch && !amountMatched) return false;
      }
      return true;
    }).length;
  }, [expenses, draftRecordNature, draftCat, draftPaymentMethod, draftBank, draftStartDate, draftEndDate, draftMinAmount, search, categoryLookupMap]);

  // Split filtered records into Variable Daily Spends vs Loan / Debt Repayments
  const dailyFilteredExpenses = useMemo(
    () => filteredExpenses.filter(e => !isDebtRecord(e)),
    [filteredExpenses, categoryLookupMap]
  );
  const debtFilteredExpenses = useMemo(
    () => filteredExpenses.filter(e => isDebtRecord(e)),
    [filteredExpenses, categoryLookupMap]
  );

  // Analytical Metrics Computations
  const totalDailySpendAmount = useMemo(
    () => dailyFilteredExpenses.reduce((sum, e) => sum + Number(e.amount), 0),
    [dailyFilteredExpenses]
  );
  const totalDebtRepaidAmount = useMemo(
    () => debtFilteredExpenses.reduce((sum, e) => sum + Number(e.amount), 0),
    [debtFilteredExpenses]
  );
  const totalFilteredAmount = useMemo(() => {
    return filteredExpenses.reduce((sum, e) => sum + Number(e.amount), 0);
  }, [filteredExpenses]);

  // Duplicate Transaction Detector: same date, same amount, same description or bank
  const duplicateExpenseIds = useMemo(() => {
    const duplicates = new Set<number>();
    const seen = new Map<string, number>();

    expenses.filter(e => e.isActive).forEach(e => {
      const key = `${e.expenseDate}_${Number(e.amount)}_${e.bankAccountId || 'nobank'}_${(e.description || '').trim().toLowerCase()}`;
      if (seen.has(key)) {
        duplicates.add(e.id);
        duplicates.add(seen.get(key)!);
      } else {
        seen.set(key, e.id);
      }
    });
    return duplicates;
  }, [expenses]);

  // Week-over-Week Pace: compare last 7 days vs previous 7 days daily variable outflow (excludes Loan/Debt Repayments)
  const wowPace = useMemo(() => {
    const now = new Date();
    const nowTime = now.getTime();
    const dayMs = 86400000;
    let last7Days = 0;
    let prev7Days = 0;

    expenses.filter(e => e.isActive && !isDebtRecord(e)).forEach(e => {
      const dTime = new Date(e.expenseDate).getTime();
      const diffDays = Math.floor((nowTime - dTime) / dayMs);
      if (diffDays >= 0 && diffDays < 7) {
        last7Days += Number(e.amount);
      } else if (diffDays >= 7 && diffDays < 14) {
        prev7Days += Number(e.amount);
      }
    });

    const diff = last7Days - prev7Days;
    const pct = prev7Days > 0 ? Math.round((Math.abs(diff) / prev7Days) * 100) : 0;
    return { last7Days, prev7Days, diff, pct, isLower: diff <= 0 };
  }, [expenses, categoryLookupMap]);

  const txCount = filteredExpenses.length;
  const dailyTxCount = dailyFilteredExpenses.length;
  const avgTicket = dailyTxCount > 0 ? Math.round(totalDailySpendAmount / dailyTxCount) : 0;

  const uniqueDates = useMemo(() => {
    return Array.from(new Set(dailyFilteredExpenses.map(e => e.expenseDate)));
  }, [dailyFilteredExpenses]);

  const activeDaysCount = Math.max(1, uniqueDates.length);
  const avgDailySpend = Math.round(totalDailySpendAmount / activeDaysCount);

  const maxExpense = useMemo(() => {
    if (dailyFilteredExpenses.length === 0) return null;
    return dailyFilteredExpenses.reduce((max, e) => (Number(e.amount) > Number(max.amount) ? e : max), dailyFilteredExpenses[0]);
  }, [dailyFilteredExpenses]);

  // Daily Variable Category Distribution & Aggregates (excludes Debt/Loan Repayments)
  const categoryStats = useMemo(() => {
    const map = new Map<number, { id: number; name: string; icon: string; amount: number; count: number }>();
    dailyFilteredExpenses.forEach(e => {
      const cur = map.get(e.categoryId) || {
        id: e.categoryId,
        name: e.categoryName || 'Other',
        icon: e.categoryIcon || '📦',
        amount: 0,
        count: 0
      };
      cur.amount += Number(e.amount);
      cur.count += 1;
      map.set(e.categoryId, cur);
    });

    return Array.from(map.values())
      .sort((a, b) => b.amount - a.amount)
      .map((item, index) => ({
        ...item,
        color: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
        percentage: totalDailySpendAmount > 0 ? Math.round((item.amount / totalDailySpendAmount) * 100) : 0
      }));
  }, [dailyFilteredExpenses, totalDailySpendAmount]);

  // Loan & Debt Repayment Category Distribution & Aggregates
  const DEBT_CHART_COLORS = ['#8b5cf6', '#ef4444', '#f59e0b', '#ec4899', '#0ea5e9', '#6366f1'];
  const debtCategoryStats = useMemo(() => {
    const map = new Map<number, { id: number; name: string; icon: string; amount: number; count: number }>();
    debtFilteredExpenses.forEach(e => {
      const cur = map.get(e.categoryId) || {
        id: e.categoryId,
        name: e.categoryName || 'Debt Repayment',
        icon: e.categoryIcon || '💳',
        amount: 0,
        count: 0
      };
      cur.amount += Number(e.amount);
      cur.count += 1;
      map.set(e.categoryId, cur);
    });

    return Array.from(map.values())
      .sort((a, b) => b.amount - a.amount)
      .map((item, index) => ({
        ...item,
        color: DEBT_CHART_COLORS[index % DEBT_CHART_COLORS.length],
        percentage: totalDebtRepaidAmount > 0 ? Math.round((item.amount / totalDebtRepaidAmount) * 100) : 0
      }));
  }, [debtFilteredExpenses, totalDebtRepaidAmount]);

  const debtChronologicalData = useMemo(() => {
    const dayMap = new Map<string, { date: string; amount: number; count: number; labels: string[] }>();
    debtFilteredExpenses.forEach(e => {
      const cur = dayMap.get(e.expenseDate) || { date: e.expenseDate, amount: 0, count: 0, labels: [] };
      cur.amount += Number(e.amount);
      cur.count += 1;
      const lbl = e.description || e.categoryName || 'Repayment';
      if (!cur.labels.includes(lbl)) cur.labels.push(lbl);
      dayMap.set(e.expenseDate, cur);
    });
    return Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [debtFilteredExpenses]);

  const topCategory = categoryStats[0] || null;

  // Payment Mode Aggregates
  const paymentMethodStats = useMemo(() => {
    const map = new Map<number, { id: number; name: string; amount: number; count: number }>();
    filteredExpenses.forEach(e => {
      const cur = map.get(e.paymentMethodId) || {
        id: e.paymentMethodId,
        name: e.paymentMethodName || 'UPI',
        amount: 0,
        count: 0
      };
      cur.amount += Number(e.amount);
      cur.count += 1;
      map.set(e.paymentMethodId, cur);
    });

    return Array.from(map.values())
      .sort((a, b) => b.amount - a.amount)
      .map(item => ({
        ...item,
        percentage: totalFilteredAmount > 0 ? Math.round((item.amount / totalFilteredAmount) * 100) : 0
      }));
  }, [filteredExpenses, totalFilteredAmount]);

  const topPaymentMethod = paymentMethodStats[0] || null;

  // Bank Account Aggregates
  const bankStats = useMemo(() => {
    const map = new Map<string, { name: string; amount: number; count: number }>();
    filteredExpenses.forEach(e => {
      const bName = e.bankName || 'Direct / Unassigned';
      const cur = map.get(bName) || { name: bName, amount: 0, count: 0 };
      cur.amount += Number(e.amount);
      cur.count += 1;
      map.set(bName, cur);
    });

    return Array.from(map.values())
      .sort((a, b) => b.amount - a.amount)
      .map(item => ({
        ...item,
        percentage: totalFilteredAmount > 0 ? Math.round((item.amount / totalFilteredAmount) * 100) : 0
      }));
  }, [filteredExpenses, totalFilteredAmount]);

  // Chronological Daily Trend Data for Chart (Daily variable spends only - excludes Debt/EMI)
  const chronologicalDailyData = useMemo(() => {
    const dayMap = new Map<string, { date: string; amount: number; count: number }>();
    dailyFilteredExpenses.forEach(e => {
      const cur = dayMap.get(e.expenseDate) || { date: e.expenseDate, amount: 0, count: 0 };
      cur.amount += Number(e.amount);
      cur.count += 1;
      dayMap.set(e.expenseDate, cur);
    });

    return Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [dailyFilteredExpenses]);

  // Date Grouped Expenses
  const groupedExpenses = useMemo(() => {
    if (!groupByDate) return [];
    const groups: { date: string; total: number; items: Expense[] }[] = [];
    const groupMap = new Map<string, { total: number; items: Expense[] }>();

    filteredExpenses.forEach(exp => {
      const cur = groupMap.get(exp.expenseDate) || { total: 0, items: [] };
      cur.total += Number(exp.amount);
      cur.items.push(exp);
      groupMap.set(exp.expenseDate, cur);
    });

    // Sort descending by date
    const sortedKeys = Array.from(groupMap.keys()).sort((a, b) => b.localeCompare(a));
    sortedKeys.forEach(date => {
      const grp = groupMap.get(date)!;
      groups.push({ date, total: grp.total, items: grp.items });
    });

    return groups;
  }, [filteredExpenses, groupByDate]);

  // Daily velocity analysis: day-over-day changes, increased vs decreased days
  const dailyVelocityAnalysis = useMemo(() => {
    const dailyTargetCap = metrics?.dailyTarget || 700;
    let increasedCount = 0;
    let decreasedCount = 0;
    let flatCount = 0;
    let totalSpend = 0;

    const items = chronologicalDailyData.map((d, idx) => {
      totalSpend += d.amount;
      const prev = idx > 0 ? chronologicalDailyData[idx - 1].amount : null;
      let delta = 0;
      let percentChange = 0;
      let trend: 'first' | 'up' | 'down' | 'flat' = 'first';

      if (prev !== null) {
        delta = d.amount - prev;
        if (delta > 0) {
          trend = 'up';
          increasedCount++;
        } else if (delta < 0) {
          trend = 'down';
          decreasedCount++;
        } else {
          trend = 'flat';
          flatCount++;
        }
        percentChange = prev > 0 ? Math.round((Math.abs(delta) / prev) * 100) : 100;
      }

      return {
        ...d,
        prev,
        delta,
        percentChange,
        trend,
        isOverCap: d.amount > dailyTargetCap
      };
    });

    const avgDaily = chronologicalDailyData.length > 0 ? Math.round(totalSpend / chronologicalDailyData.length) : 0;

    return {
      items,
      increasedCount,
      decreasedCount,
      flatCount,
      avgDaily,
      dailyTargetCap
    };
  }, [chronologicalDailyData, metrics?.dailyTarget]);

  // Chart 1: Daily Velocity Trend Chart Data & Options
  const trendChartData = useMemo(() => {
    const labels = chronologicalDailyData.map(d => {
      const parts = d.date.split('-');
      if (parts.length === 3) {
        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const mIdx = parseInt(parts[1], 10) - 1;
        return `${parseInt(parts[2], 10)} ${monthNames[mIdx] || ''}`;
      }
      return d.date;
    });

    const amounts = chronologicalDailyData.map(d => d.amount);
    const targetLineData = chronologicalDailyData.map(() => dailyVelocityAnalysis.dailyTargetCap);

    const pointColors = dailyVelocityAnalysis.items.map(it => {
      if (it.trend === 'up') return '#f43f5e'; // Rose - increased
      if (it.trend === 'down') return '#10b981'; // Emerald - decreased
      return '#38bdf8'; // Sky - first or flat
    });

    const barColors = dailyVelocityAnalysis.items.map(it => {
      if (it.trend === 'up') return 'rgba(244, 63, 94, 0.75)';
      if (it.trend === 'down') return 'rgba(16, 185, 129, 0.75)';
      return 'rgba(56, 189, 248, 0.75)';
    });

    const comboBarColors = dailyVelocityAnalysis.items.map(it => {
      if (it.trend === 'up') return 'rgba(244, 63, 94, 0.28)';
      if (it.trend === 'down') return 'rgba(16, 185, 129, 0.28)';
      return 'rgba(56, 189, 248, 0.28)';
    });

    const targetDataset = {
      type: 'line' as const,
      label: 'Daily Target Cap',
      data: targetLineData,
      borderColor: 'rgba(251, 191, 36, 0.85)',
      borderDash: [5, 5],
      borderWidth: 1.5,
      pointRadius: 0,
      pointHoverRadius: 0,
      fill: false,
      order: 3
    };

    if (dailyChartType === 'line') {
      return {
        labels,
        datasets: [
          {
            type: 'line' as const,
            label: 'Velocity Trend',
            data: amounts,
            borderColor: '#38bdf8',
            backgroundColor: 'rgba(56, 189, 248, 0.12)',
            fill: true,
            borderWidth: 2.5,
            tension: 0.35,
            pointBackgroundColor: pointColors,
            pointBorderColor: '#ffffff',
            pointBorderWidth: 1.5,
            pointRadius: 5,
            pointHoverRadius: 7,
            order: 1
          },
          targetDataset
        ]
      };
    }

    if (dailyChartType === 'bar') {
      return {
        labels,
        datasets: [
          {
            type: 'bar' as const,
            label: 'Daily Outflow',
            data: amounts,
            backgroundColor: barColors,
            hoverBackgroundColor: pointColors,
            borderRadius: 6,
            borderSkipped: false,
            order: 1
          },
          targetDataset
        ]
      };
    }

    // Default 'combo' (Bar + Line overlay + Target cap)
    return {
      labels,
      datasets: [
        {
          type: 'line' as const,
          label: 'Velocity Trend',
          data: amounts,
          borderColor: '#38bdf8',
          borderWidth: 2.5,
          tension: 0.35,
          pointBackgroundColor: pointColors,
          pointBorderColor: '#ffffff',
          pointBorderWidth: 1.5,
          pointRadius: 5,
          pointHoverRadius: 7,
          order: 1
        },
        {
          type: 'bar' as const,
          label: 'Daily Outflow',
          data: amounts,
          backgroundColor: comboBarColors,
          hoverBackgroundColor: barColors,
          borderRadius: 6,
          borderSkipped: false,
          order: 2
        },
        targetDataset
      ]
    };
  }, [chronologicalDailyData, dailyVelocityAnalysis, dailyChartType]);

  const trendChartOptions = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#0f172a',
        titleColor: '#f8fafc',
        bodyColor: '#e2e8f0',
        borderColor: 'rgba(255, 255, 255, 0.15)',
        borderWidth: 1,
        padding: 10,
        boxPadding: 4,
        callbacks: {
          label: (ctx: any) => {
            const val = Number(ctx.raw);
            if (ctx.dataset.label === 'Daily Target Cap') {
              return `Target Cap: ₹${val.toLocaleString('en-IN')}`;
            }
            return `Spent: ₹${val.toLocaleString('en-IN')}`;
          },
          afterLabel: (ctx: any) => {
            if (ctx.dataset.label === 'Daily Target Cap') return '';
            const idx = ctx.dataIndex;
            const item = dailyVelocityAnalysis.items[idx];
            if (!item) return '';

            const lines: string[] = [];
            if (item.trend === 'up') {
              lines.push(`▲ Increased by +₹${item.delta.toLocaleString('en-IN')} (+${item.percentChange}%) vs prev day`);
            } else if (item.trend === 'down') {
              lines.push(`▼ Decreased by -₹${Math.abs(item.delta).toLocaleString('en-IN')} (-${item.percentChange}%) vs prev day`);
            } else if (item.trend === 'flat') {
              lines.push(`▶ Same as prev day (₹0 change)`);
            } else {
              lines.push(`• First recorded day`);
            }

            if (item.isOverCap) {
              lines.push(`⚠ Exceeded daily cap by +₹${(item.amount - dailyVelocityAnalysis.dailyTargetCap).toLocaleString('en-IN')}`);
            } else {
              lines.push(`✓ ₹${(dailyVelocityAnalysis.dailyTargetCap - item.amount).toLocaleString('en-IN')} below daily cap`);
            }

            return lines;
          }
        }
      }
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: '#94a3b8', font: { size: 10 } }
      },
      y: {
        grid: { color: 'rgba(255, 255, 255, 0.05)' },
        ticks: {
          color: '#94a3b8',
          font: { size: 10 },
          callback: (value: any) => `₹${value >= 1000 ? `${(value / 1000).toFixed(0)}k` : value}`
        }
      }
    }
  }), [dailyVelocityAnalysis]);

  // Chart 2: Category Distribution Doughnut Chart Data & Options
  const categoryChartData = {
    labels: categoryStats.map(c => `${c.icon} ${c.name}`),
    datasets: [
      {
        data: categoryStats.map(c => c.amount),
        backgroundColor: categoryStats.map(c => c.color),
        borderColor: '#0b1120',
        borderWidth: 2,
        hoverOffset: 6
      }
    ]
  };

  const categoryChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '72%',
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#111827',
        titleColor: '#f8fafc',
        bodyColor: '#10b981',
        borderColor: 'rgba(255, 255, 255, 0.1)',
        borderWidth: 1,
        padding: 10,
        callbacks: {
          label: (ctx: any) => {
            const val = Number(ctx.raw);
            const pct = totalDailySpendAmount > 0 ? Math.round((val / totalDailySpendAmount) * 100) : 0;
            return `₹${val.toLocaleString('en-IN')} (${pct}%)`;
          }
        }
      }
    }
  };

  // Chart 3: Cumulative Outflow Curve vs Linear Budget Benchmark
  const cumulativeCurveData = useMemo(() => {
    let running = 0;
    const dailyTargetCap = metrics?.dailyTarget || 700;
    return chronologicalDailyData.map((d, i) => {
      running += Number(d.amount);
      return {
        date: d.date,
        actual: running,
        benchmark: (i + 1) * dailyTargetCap
      };
    });
  }, [chronologicalDailyData, metrics?.dailyTarget]);

  const cumulativeChartData = {
    labels: cumulativeCurveData.map(c => {
      const parts = c.date.split('-');
      if (parts.length === 3) {
        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const mIdx = parseInt(parts[1], 10) - 1;
        return `${parseInt(parts[2], 10)} ${monthNames[mIdx] || ''}`;
      }
      return c.date;
    }),
    datasets: [
      {
        type: 'line' as const,
        label: 'Actual Cumulative Outflow (₹)',
        data: cumulativeCurveData.map(c => c.actual),
        borderColor: '#10b981',
        backgroundColor: 'rgba(16, 185, 129, 0.12)',
        fill: true,
        tension: 0.3,
        borderWidth: 2.5,
        pointRadius: 3,
        pointBackgroundColor: '#10b981'
      },
      {
        type: 'line' as const,
        label: 'Ideal Budget Benchmark (₹)',
        data: cumulativeCurveData.map(c => c.benchmark),
        borderColor: '#f59e0b',
        borderDash: [5, 5],
        borderWidth: 2,
        pointRadius: 0,
        fill: false
      }
    ]
  };

  const cumulativeChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: { color: '#94a3b8', font: { size: 10 } }
      },
      tooltip: {
        backgroundColor: '#111827',
        callbacks: {
          label: (ctx: any) => `${ctx.dataset.label}: ₹${Number(ctx.raw).toLocaleString('en-IN')}`
        }
      }
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: '#94a3b8', font: { size: 10 } } },
      y: {
        grid: { color: 'rgba(255, 255, 255, 0.05)' },
        ticks: {
          color: '#94a3b8',
          font: { size: 10 },
          callback: (v: any) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`
        }
      }
    }
  };

  // Chart 4: Day-of-Week Velocity Distribution
  const dayOfWeekData = useMemo(() => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const totals = [0, 0, 0, 0, 0, 0, 0];
    const counts = [0, 0, 0, 0, 0, 0, 0];
    filteredExpenses.forEach(e => {
      if (isDebtRecord(e)) return;
      const d = new Date(e.expenseDate);
      const dayIdx = (d.getDay() + 6) % 7;
      totals[dayIdx] += Number(e.amount);
      counts[dayIdx] += 1;
    });
    return days.map((day, idx) => ({
      day,
      amount: Math.round(totals[idx] * 100) / 100,
      count: counts[idx]
    }));
  }, [filteredExpenses]);

  const dowChartData = {
    labels: dayOfWeekData.map(d => d.day),
    datasets: [
      {
        label: 'Weekday Outflow (₹)',
        data: dayOfWeekData.map(d => d.amount),
        backgroundColor: 'rgba(56, 189, 248, 0.75)',
        hoverBackgroundColor: '#38bdf8',
        borderRadius: 6
      }
    ]
  };

  const dowChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#111827',
        callbacks: {
          label: (ctx: any) => `Spent: ₹${Number(ctx.raw).toLocaleString('en-IN')}`
        }
      }
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: '#94a3b8', font: { size: 10 } } },
      y: {
        grid: { color: 'rgba(255, 255, 255, 0.05)' },
        ticks: {
          color: '#94a3b8',
          font: { size: 10 },
          callback: (v: any) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`
        }
      }
    }
  };

  // Chart 5: Weekly Cycle Performance Bar Chart
  const weeklyBuckets = metrics?.weeklyCycleBuckets || [];
  const weeklyBucketsChartData = {
    labels: weeklyBuckets.map(b => `Wk ${b.weekNumber}`),
    datasets: [
      {
        label: 'Actual Spent (₹)',
        data: weeklyBuckets.map(b => b.spentAmount),
        backgroundColor: weeklyBuckets.map(b =>
          b.spentAmount > b.targetAmount ? 'rgba(239, 68, 68, 0.8)' : 'rgba(16, 185, 129, 0.8)'
        ),
        borderRadius: 6
      },
      {
        type: 'line' as const,
        label: 'Weekly Target Cap (₹)',
        data: weeklyBuckets.map(b => b.targetAmount),
        borderColor: '#f59e0b',
        borderDash: [5, 5],
        borderWidth: 2,
        pointRadius: 4,
        pointBackgroundColor: '#f59e0b',
        fill: false
      }
    ]
  };

  const weeklyBucketsChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: { color: '#94a3b8', font: { size: 10 } }
      },
      tooltip: {
        backgroundColor: '#111827',
        callbacks: {
          label: (ctx: any) => `${ctx.dataset.label}: ₹${Number(ctx.raw).toLocaleString('en-IN')}`
        }
      }
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: '#94a3b8', font: { size: 10 } } },
      y: {
        grid: { color: 'rgba(255, 255, 255, 0.05)' },
        ticks: {
          color: '#94a3b8',
          font: { size: 10 },
          callback: (v: any) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`
        }
      }
    }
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
      {/* 1. TOP BENTO LEDGER HEADER */}
      <div className="d-flex align-items-center justify-content-between pt-1">
        <div>
          <p className="fs-9 fw-medium mb-0" style={{ color: 'var(--ios-text-secondary, #94A3B8)' }}>
            Financial Records
          </p>
          <h2 className="fs-5 fw-bold tracking-tight mb-0" style={{ color: 'var(--ios-text-primary, #F8FAFC)' }}>
            Expense Ledger
          </h2>
        </div>

        {/* View Switcher & Export */}
        <div className="d-flex align-items-center gap-1.5">
          <div
            className="p-1 rounded-3 d-flex align-items-center border"
            style={{
              backgroundColor: 'var(--ios-surface-card, #111827)',
              borderColor: 'var(--ios-border-hairline, #1F2937)'
            }}
          >
            <button
              type="button"
              className={`btn btn-sm px-2.5 py-1 rounded-2 fs-8 fw-semibold border-0 cursor-pointer transition ${
                viewMode === 'ledger'
                  ? 'btn-success text-white shadow-sm'
                  : 'text-dim text-hover-white bg-transparent'
              }`}
              onClick={() => setViewMode('ledger')}
            >
              Transactions
            </button>
            <button
              type="button"
              className={`btn btn-sm px-2.5 py-1 rounded-2 fs-8 fw-semibold border-0 cursor-pointer transition ${
                viewMode === 'charts'
                  ? 'btn-success text-white shadow-sm'
                  : 'text-dim text-hover-white bg-transparent'
              }`}
              onClick={() => setViewMode('charts')}
            >
              Charts &amp; Debt
            </button>
            <button
              type="button"
              className={`d-none d-md-inline-flex btn btn-sm px-2.5 py-1 rounded-2 fs-8 fw-semibold border-0 cursor-pointer transition ${
                viewMode === 'hybrid'
                  ? 'btn-success text-white shadow-sm'
                  : 'text-dim text-hover-white bg-transparent'
              }`}
              onClick={() => setViewMode('hybrid')}
            >
              Both
            </button>
          </div>

          <button
            type="button"
            className="btn btn-sm d-flex align-items-center justify-content-center p-2 rounded-3 border cursor-pointer transition"
            style={{
              backgroundColor: 'var(--ios-surface-card, #111827)',
              borderColor: 'var(--ios-border-hairline, #1F2937)',
              color: 'var(--ios-text-secondary, #94A3B8)'
            }}
            onClick={() => exportToCSV(filteredExpenses)}
            title="Download CSV"
          >
            <Download size={14} />
          </button>
        </div>
      </div>

      {/* 2. 2-COLUMN BENTO METRIC CARDS (Clean tabular numbers, zero text wrapping bugs!) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: '12px',
          width: '100%',
        }}
      >
        <div
          className="rounded-2xl border transition-all"
          style={{
            backgroundColor: 'var(--ios-surface-card, #111827)',
            borderColor: 'var(--ios-border-hairline, #1F2937)',
            boxShadow: 'var(--ios-card-shadow, none)',
            padding: '14px 16px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div className="d-flex align-items-center justify-content-between mb-1.5">
            <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--ios-text-secondary, #94A3B8)' }}>
              {recordNatureFilter === 'debt' ? 'Loan / Debt Repaid' : 'Daily Spends'}
            </span>
            <ArrowUpRight size={14} style={{ color: recordNatureFilter === 'debt' ? '#A855F7' : 'var(--ios-status-danger, #F43F5E)' }} />
          </div>
          <div
            style={{
              fontSize: '18px',
              fontWeight: 700,
              fontVariantNumeric: 'tabular-nums',
              letterSpacing: '-0.02em',
              color: 'var(--ios-text-primary, #F8FAFC)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {formatAmount(recordNatureFilter === 'debt' ? totalDebtRepaidAmount : totalDailySpendAmount)}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--ios-text-muted, #64748B)', marginTop: '2px' }}>
            {recordNatureFilter === 'debt'
              ? `${debtFilteredExpenses.length} debt repayments`
              : `${dailyTxCount} daily txns${totalDebtRepaidAmount > 0 ? ` • +${formatAmount(totalDebtRepaidAmount)} Debt` : ''}`}
          </div>
        </div>

        <div
          className="rounded-2xl border transition-all"
          style={{
            backgroundColor: 'var(--ios-surface-card, #111827)',
            borderColor: 'var(--ios-border-hairline, #1F2937)',
            boxShadow: 'var(--ios-card-shadow, none)',
            padding: '14px 16px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div className="d-flex align-items-center justify-content-between mb-1.5">
            <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--ios-text-secondary, #94A3B8)' }}>
              {recordNatureFilter === 'debt' ? 'Total Bank Outflow' : 'Daily Velocity / Day'}
            </span>
            <Clock size={14} style={{ color: 'var(--ios-accent-primary, #6366F1)' }} />
          </div>
          <div
            style={{
              fontSize: '18px',
              fontWeight: 700,
              fontVariantNumeric: 'tabular-nums',
              letterSpacing: '-0.02em',
              color: 'var(--ios-text-primary, #F8FAFC)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {formatAmount(recordNatureFilter === 'debt' ? totalFilteredAmount : avgDailySpend)}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--ios-text-muted, #64748B)', marginTop: '2px' }}>
            {recordNatureFilter === 'debt'
              ? `Debited from accounts`
              : `Avg ${formatAmount(avgTicket)}/daily txn`}
          </div>
        </div>
      </div>

      {/* 3. DYNAMIC SALARY RUNWAY STRIP */}
      {metrics && (
        <div
          className="rounded-2xl border transition-all"
          style={{
            backgroundColor: 'var(--ios-surface-card, #111827)',
            borderColor: 'var(--ios-border-hairline, #1F2937)',
            boxShadow: 'var(--ios-card-shadow, none)',
            padding: '12px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '10px',
                backgroundColor: 'var(--ios-accent-soft, rgba(99,102,241,0.16))',
                color: 'var(--ios-accent-primary, #6366F1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Compass size={16} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: '13px',
                  fontWeight: 700,
                  color: 'var(--ios-text-primary, #F8FAFC)',
                  fontVariantNumeric: 'tabular-nums',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                Safe Daily: {formatAmount(metrics.dailySalaryRunway || 0)}/d
              </div>
              <div
                style={{
                  fontSize: '11px',
                  color: 'var(--ios-text-muted, #64748B)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {formatAmount(metrics.remainingThisMonth)} pool • {metrics.salaryCycle?.remainingDaysToSalary || 9}d left
              </div>
            </div>
          </div>
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            <div
              style={{
                fontSize: '13px',
                fontWeight: 700,
                color: 'var(--ios-status-success, #10B981)',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {formatAmount(metrics.maxCanSpendThisWeek ?? Math.max(0, (metrics.weeklyTargetFixed || 4900) - metrics.spentThisWeek))} left
            </div>
            <div style={{ fontSize: '11px', color: 'var(--ios-text-muted, #64748B)' }}>
              of {formatAmount(metrics.weeklyTargetFixed || 4900)}
            </div>
          </div>
        </div>
      )}

      {/* 4. MOBILE-NATIVE SEARCH & FILTER TRIGGER BAR */}
      <div className="d-flex flex-column gap-2">
        <div className="d-flex align-items-center gap-2">
          {/* Search Input */}
          <div
            className="ios-input-group d-flex align-items-center gap-2 flex-grow-1"
            style={{
              minHeight: '46px',
              borderRadius: '14px',
              padding: '0 12px',
              background: 'var(--ios-surface-card, #111827)',
              border: '1px solid var(--ios-border-hairline, #1F2937)'
            }}
          >
            <Search size={17} className="text-dim flex-shrink-0" />
            <input
              ref={searchInputRef}
              type="search"
              inputMode="search"
              enterKeyHint="search"
              className="ios-input flex-grow-1 bg-transparent border-0"
              placeholder="Search notes, bank, >500..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  searchInputRef.current?.blur();
                }
              }}
              style={{ fontSize: '16px', outline: 'none', boxShadow: 'none', color: 'var(--ios-text-primary, #F8FAFC)' }}
            />
            {search && (
              <button
                type="button"
                className="btn btn-sm btn-link text-dim p-0 text-decoration-none border-0 d-flex align-items-center justify-content-center"
                onClick={() => setSearch('')}
                title="Clear search"
                style={{ width: '26px', height: '26px' }}
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* Mobile App Filter Drawer Trigger Button */}
          <button
            type="button"
            onClick={openFilterMenu}
            className="d-flex align-items-center justify-content-center gap-1.5 px-3 rounded-2xl border cursor-pointer transition active:scale-95 flex-shrink-0"
            style={{
              minHeight: '46px',
              backgroundColor: activeFilterCount > 0 ? 'rgba(16, 185, 129, 0.16)' : 'var(--ios-surface-card, #111827)',
              borderColor: activeFilterCount > 0 ? 'rgba(16, 185, 129, 0.5)' : 'var(--ios-border-hairline, #1F2937)',
              color: activeFilterCount > 0 ? '#10B981' : 'var(--ios-text-primary, #F8FAFC)'
            }}
          >
            <SlidersHorizontal size={16} />
            <span className="fs-8 fw-bold">Filter</span>
            {activeFilterCount > 0 && (
              <span
                className="rounded-pill px-1.5 py-0 fw-bold text-white"
                style={{ fontSize: '10px', backgroundColor: '#10B981', minWidth: '18px', textAlign: 'center' }}
              >
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Active Filter Summary Chips (Only shown when filters are applied) */}
        {(activeFilterCount > 0 || search) && (
          <div className="d-flex align-items-center gap-1.5 overflow-x-auto scrollbar-none flex-nowrap pb-0.5">
            {recordNatureFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setRecordNatureFilter('all')}
                className="ios-chip active py-0.5 px-2.5 fs-9 d-inline-flex align-items-center gap-1 text-nowrap flex-shrink-0"
              >
                <span>{recordNatureFilter === 'daily' ? '🛒 Daily Spends' : '🏦 Loan & Debt'}</span>
                <X size={11} />
              </button>
            )}
            {(startDate || endDate) && (
              <button
                type="button"
                onClick={() => { setStartDate(''); setEndDate(''); setActivePreset('all'); }}
                className="ios-chip active py-0.5 px-2.5 fs-9 d-inline-flex align-items-center gap-1 text-nowrap flex-shrink-0"
              >
                <span>📅 {activePreset !== 'all' && activePreset !== 'custom' ? activePreset : `${startDate || '...'} → ${endDate || '...'}`}</span>
                <X size={11} />
              </button>
            )}
            {selectedCat !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedCat('all')}
                className="ios-chip active py-0.5 px-2.5 fs-9 d-inline-flex align-items-center gap-1 text-nowrap flex-shrink-0"
              >
                <span>
                  {categories.find(c => c.id === parseInt(selectedCat, 10))?.icon}{' '}
                  {categories.find(c => c.id === parseInt(selectedCat, 10))?.name || 'Category'}
                </span>
                <X size={11} />
              </button>
            )}
            {selectedPaymentMethod !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedPaymentMethod('all')}
                className="ios-chip active py-0.5 px-2.5 fs-9 d-inline-flex align-items-center gap-1 text-nowrap flex-shrink-0"
              >
                <span>💳 {paymentMethods.find(p => p.id === parseInt(selectedPaymentMethod, 10))?.name || 'Mode'}</span>
                <X size={11} />
              </button>
            )}
            {selectedBank !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedBank('all')}
                className="ios-chip active py-0.5 px-2.5 fs-9 d-inline-flex align-items-center gap-1 text-nowrap flex-shrink-0"
              >
                <span>🏛️ {selectedBank}</span>
                <X size={11} />
              </button>
            )}
            {minAmount > 0 && (
              <button
                type="button"
                onClick={() => { setMinAmount(0); setActivePreset('all'); }}
                className="ios-chip active py-0.5 px-2.5 fs-9 d-inline-flex align-items-center gap-1 text-nowrap flex-shrink-0"
              >
                <span>💎 ≥ ₹{minAmount}</span>
                <X size={11} />
              </button>
            )}
            <button
              type="button"
              onClick={resetFilters}
              className="btn btn-sm btn-link text-danger p-0 ms-1 fs-9 fw-bold text-decoration-none text-nowrap flex-shrink-0 d-inline-flex align-items-center gap-1"
            >
              <RotateCcw size={11} /> Clear All
            </button>
          </div>
        )}
      </div>

      {/* 4. VISUAL CHARTING SUITE (Rendered in Hybrid and Charts Focus modes) */}
      {(viewMode === 'hybrid' || viewMode === 'charts') && (
        <div className="row g-3">
          {/* Chart 1: Outflow Velocity (Tabbed: Daily Trend vs Weekly Cycle) */}
          <div className="col-12 col-lg-7">
            <div
              className="glass-card p-3 p-md-4 rounded-4 h-100"
              style={{
                background: 'var(--ios-surface-card, #111827)',
                border: '1px solid var(--ios-border-hairline, #1F2937)'
              }}
            >
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                <div className="d-flex align-items-center gap-2">
                  <div
                    className="rounded-3 d-flex align-items-center justify-content-center"
                    style={{
                      width: '32px',
                      height: '32px',
                      background: velocityPeriod === 'daily' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(14, 165, 233, 0.15)',
                      color: velocityPeriod === 'daily' ? '#10b981' : '#38bdf8'
                    }}
                  >
                    {velocityPeriod === 'daily' ? <TrendingDown size={16} /> : <BarChart3 size={16} />}
                  </div>
                  <div>
                    <h6 className="text-white fw-bold mb-0">
                      {velocityPeriod === 'daily' ? 'Daily Outflow Velocity' : 'Weekly Cycle Performance'}
                    </h6>
                    <span className="text-dim fs-9">
                      {velocityPeriod === 'daily'
                        ? 'Chronological spending trend across ledger'
                        : `Cycle weekly buckets vs ₹${metrics?.weeklyTargetFixed || 4900}/wk cap`}
                    </span>
                  </div>
                </div>

                <div className="d-flex flex-wrap align-items-center gap-2">
                  {/* Daily Chart Representation: Combo / Line / Bar */}
                  {velocityPeriod === 'daily' && (
                    <div
                      className="d-inline-flex p-1 rounded-pill"
                      style={{
                        backgroundColor: 'rgba(255, 255, 255, 0.06)',
                        border: '1px solid rgba(255, 255, 255, 0.1)'
                      }}
                      title="Switch daily chart format"
                    >
                      <button
                        type="button"
                        onClick={() => setDailyChartType('combo')}
                        className="btn btn-sm px-2.5 py-0.5 rounded-pill fs-9 fw-bold border-0 transition"
                        style={{
                          backgroundColor: dailyChartType === 'combo' ? '#38bdf8' : 'transparent',
                          color: dailyChartType === 'combo' ? '#0b1120' : 'rgba(255, 255, 255, 0.6)'
                        }}
                      >
                        Combo
                      </button>
                      <button
                        type="button"
                        onClick={() => setDailyChartType('line')}
                        className="btn btn-sm px-2.5 py-0.5 rounded-pill fs-9 fw-bold border-0 transition"
                        style={{
                          backgroundColor: dailyChartType === 'line' ? '#38bdf8' : 'transparent',
                          color: dailyChartType === 'line' ? '#0b1120' : 'rgba(255, 255, 255, 0.6)'
                        }}
                      >
                        Line
                      </button>
                      <button
                        type="button"
                        onClick={() => setDailyChartType('bar')}
                        className="btn btn-sm px-2.5 py-0.5 rounded-pill fs-9 fw-bold border-0 transition"
                        style={{
                          backgroundColor: dailyChartType === 'bar' ? '#38bdf8' : 'transparent',
                          color: dailyChartType === 'bar' ? '#0b1120' : 'rgba(255, 255, 255, 0.6)'
                        }}
                      >
                        Bar
                      </button>
                    </div>
                  )}

                  {/* Segmented Pill Tabs */}
                  <div
                    className="d-inline-flex p-1 rounded-pill"
                    style={{
                      backgroundColor: 'rgba(255, 255, 255, 0.06)',
                      border: '1px solid rgba(255, 255, 255, 0.1)'
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setVelocityPeriod('daily')}
                      className="btn btn-sm px-2.5 py-0.5 rounded-pill fs-9 fw-bold border-0 transition"
                      style={{
                        backgroundColor: velocityPeriod === 'daily' ? '#10b981' : 'transparent',
                        color: velocityPeriod === 'daily' ? '#ffffff' : 'rgba(255, 255, 255, 0.6)'
                      }}
                    >
                      Daily Trend
                    </button>
                    <button
                      type="button"
                      onClick={() => setVelocityPeriod('weekly')}
                      className="btn btn-sm px-2.5 py-0.5 rounded-pill fs-9 fw-bold border-0 transition"
                      style={{
                        backgroundColor: velocityPeriod === 'weekly' ? '#0ea5e9' : 'transparent',
                        color: velocityPeriod === 'weekly' ? '#ffffff' : 'rgba(255, 255, 255, 0.6)'
                      }}
                    >
                      Weekly Cycle
                    </button>
                  </div>

                  <span
                    className={`badge-soft fs-9 mono-font ${
                      velocityPeriod === 'daily' ? 'badge-soft-success' : 'badge-soft-info'
                    }`}
                  >
                    {velocityPeriod === 'daily'
                      ? `${chronologicalDailyData.length} Days`
                      : `${weeklyBuckets.length} Weeks`}
                  </span>

                  {velocityPeriod === 'daily' && wowPace.prev7Days > 0 && (
                    <span
                      className={`badge-soft fs-9 mono-font fw-bold ${
                        wowPace.isLower ? 'badge-soft-success' : 'badge-soft-danger'
                      }`}
                      title={`Last 7d (₹${wowPace.last7Days.toLocaleString('en-IN')}) vs Prev 7d (₹${wowPace.prev7Days.toLocaleString('en-IN')})`}
                    >
                      {wowPace.isLower ? `📉 -${wowPace.pct}% vs last wk` : `📈 +${wowPace.pct}% vs last wk`}
                    </span>
                  )}
                </div>
              </div>

              {velocityPeriod === 'daily' ? (
                chronologicalDailyData.length > 0 ? (
                  <>
                    <div style={{ height: '220px' }}>
                      <Chart type={dailyChartType === 'line' ? 'line' : 'bar'} data={trendChartData as any} options={trendChartOptions as any} />
                    </div>

                    {/* Day-over-Day Velocity Legend & Delta Strip */}
                    <div
                      className="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-3 pt-2"
                      style={{ borderTop: '1px solid rgba(255, 255, 255, 0.06)' }}
                    >
                      <div className="d-flex flex-wrap align-items-center gap-3 fs-9">
                        <span className="d-flex align-items-center gap-1 text-dim">
                          <span
                            className="rounded-circle d-inline-block"
                            style={{ width: '8px', height: '8px', backgroundColor: '#10b981', boxShadow: '0 0 6px rgba(16, 185, 129, 0.6)' }}
                          />
                          <span>Decreased vs prev</span>
                          <span className="badge-soft badge-soft-success px-1.5 py-0 rounded-pill mono-font fw-bold">
                            {dailyVelocityAnalysis.decreasedCount}d
                          </span>
                        </span>

                        <span className="d-flex align-items-center gap-1 text-dim">
                          <span
                            className="rounded-circle d-inline-block"
                            style={{ width: '8px', height: '8px', backgroundColor: '#f43f5e', boxShadow: '0 0 6px rgba(244, 63, 94, 0.6)' }}
                          />
                          <span>Increased vs prev</span>
                          <span className="badge-soft badge-soft-danger px-1.5 py-0 rounded-pill mono-font fw-bold">
                            {dailyVelocityAnalysis.increasedCount}d
                          </span>
                        </span>

                        <span className="d-flex align-items-center gap-1 text-dim">
                          <span
                            className="d-inline-block"
                            style={{ width: '12px', height: '0px', borderTop: '2px dashed rgba(251, 191, 36, 0.85)' }}
                          />
                          <span>Target Cap (₹{dailyVelocityAnalysis.dailyTargetCap.toLocaleString('en-IN')}/d)</span>
                        </span>
                      </div>

                      <div className="d-flex align-items-center gap-2 fs-9 text-dim">
                        <span>Avg Outflow: <strong className="text-white mono-font">₹{dailyVelocityAnalysis.avgDaily.toLocaleString('en-IN')}/day</strong></span>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="d-flex flex-column align-items-center justify-content-center py-5 text-dim fs-8">
                    <BarChart3 size={32} className="mb-2 opacity-50" />
                    No outflow recorded in selected filter range.
                  </div>
                )
              ) : weeklyBuckets.length > 0 ? (
                <div style={{ height: '220px' }}>
                  <Bar data={weeklyBucketsChartData as any} options={weeklyBucketsChartOptions as any} />
                </div>
              ) : (
                <div className="d-flex flex-column align-items-center justify-content-center py-5 text-dim fs-8">
                  <BarChart3 size={32} className="mb-2 opacity-50" />
                  No weekly cycle data available.
                </div>
              )}
            </div>
          </div>

          {/* Chart 2: Category Distribution Doughnut & Progress List */}
          <div className={viewMode === 'charts' ? 'col-12 col-lg-5' : 'col-12 col-lg-5'}>
            <div
              className="glass-card p-3 p-md-4 rounded-4 h-100"
              style={{
                background: 'var(--ios-surface-card, #111827)',
                border: '1px solid var(--ios-border-hairline, #1F2937)'
              }}
            >
              <div className="d-flex align-items-center justify-content-between mb-3">
                <div className="d-flex align-items-center gap-2">
                  <div
                    className="rounded-3 d-flex align-items-center justify-content-center"
                    style={{ width: '32px', height: '32px', background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8' }}
                  >
                    <PieChart size={16} />
                  </div>
                  <div>
                    <h6 className="text-white fw-bold mb-0">Daily Category Breakdown</h6>
                    <span className="text-dim fs-9">Variable daily spends (excl. Loan/Debt)</span>
                  </div>
                </div>
                <span className="badge-soft badge-soft-info fs-9">
                  {categoryStats.length} Categories
                </span>
              </div>

              {categoryStats.length > 0 ? (
                <div className="row g-2 align-items-center">
                  <div className="col-12 col-sm-5 d-flex justify-content-center">
                    <div style={{ width: '150px', height: '150px', position: 'relative' }}>
                      <Doughnut data={categoryChartData} options={categoryChartOptions as any} />
                      <div
                        className="position-absolute top-50 start-50 translate-middle text-center pointer-events-none"
                        style={{ pointerEvents: 'none' }}
                      >
                        <div className="fs-9 text-dim">Daily Total</div>
                        <div className="mono-font fw-bold fs-8 text-white">
                          {formatINR(totalDailySpendAmount)}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Top Category Visual List */}
                  <div className="col-12 col-sm-7">
                    <div className="d-flex flex-column gap-2" style={{ maxHeight: '180px', overflowY: 'auto' }}>
                      {categoryStats.slice(0, 5).map(cat => (
                        <div key={cat.id} className="d-flex flex-column gap-1">
                          <div className="d-flex align-items-center justify-content-between fs-8">
                            <span className="text-light d-flex align-items-center gap-1.5 text-truncate" style={{ maxWidth: '130px' }}>
                              <span>{cat.icon}</span>
                              <span className="text-truncate">{cat.name}</span>
                            </span>
                            <span className="mono-font fw-semibold text-white">
                              {formatINR(cat.amount)} <span className="text-dim fs-9">({cat.percentage}%)</span>
                            </span>
                          </div>
                          <div className="progress" style={{ height: '4px', background: 'rgba(255,255,255,0.06)' }}>
                            <div
                              className="progress-bar rounded-pill"
                              style={{ width: `${cat.percentage}%`, backgroundColor: cat.color }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="d-flex flex-column align-items-center justify-content-center py-5 text-dim fs-8">
                  <PieChart size={32} className="mb-2 opacity-50" />
                  No category data for selected filters.
                </div>
              )}
            </div>
          </div>

          {/* Chart 2B: LOAN & DEBT REPAYMENT SUMMARY & GRAPHS */}
          <div className="col-12">
            <div
              className="glass-card p-3 p-md-4 rounded-4"
              style={{
                background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.08) 0%, rgba(17, 24, 39, 0.95) 100%)',
                border: '1px solid rgba(139, 92, 246, 0.3)'
              }}
            >
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                <div className="d-flex align-items-center gap-2">
                  <div
                    className="rounded-3 d-flex align-items-center justify-content-center"
                    style={{ width: '34px', height: '34px', background: 'rgba(139, 92, 246, 0.2)', color: '#C4B5FD' }}
                  >
                    <Landmark size={17} />
                  </div>
                  <div>
                    <h6 className="text-white fw-bold mb-0">Loan &amp; Debt Repayment Summary &amp; Graph</h6>
                    <span className="text-dim fs-9">
                      Debited from bank accounts &amp; excluded from Daily Spend Split
                    </span>
                  </div>
                </div>
                <div className="d-flex align-items-center gap-2">
                  <span
                    className="px-2.5 py-1 rounded-pill fs-9 fw-bold mono-font"
                    style={{ backgroundColor: 'rgba(139, 92, 246, 0.2)', color: '#DDD6FE', border: '1px solid rgba(139, 92, 246, 0.35)' }}
                  >
                    Total Repaid: {formatAmount(totalDebtRepaidAmount)}
                  </span>
                  <span className="badge-soft badge-soft-info fs-9">
                    {debtFilteredExpenses.length} Payments
                  </span>
                </div>
              </div>

              {debtFilteredExpenses.length > 0 ? (
                <div className="row g-3 align-items-center">
                  {/* Left: Debt Category Doughnut + Breakdown List */}
                  <div className="col-12 col-lg-5">
                    <div className="row g-2 align-items-center">
                      <div className="col-12 col-sm-5 d-flex justify-content-center">
                        <div style={{ width: '145px', height: '145px', position: 'relative' }}>
                          <Doughnut
                            data={{
                              labels: debtCategoryStats.map(c => `${c.icon} ${c.name}`),
                              datasets: [
                                {
                                  data: debtCategoryStats.map(c => c.amount),
                                  backgroundColor: debtCategoryStats.map(c => c.color),
                                  borderColor: '#0b1120',
                                  borderWidth: 2
                                }
                              ]
                            }}
                            options={{
                              responsive: true,
                              maintainAspectRatio: false,
                              cutout: '70%',
                              plugins: {
                                legend: { display: false },
                                tooltip: {
                                  backgroundColor: '#111827',
                                  callbacks: {
                                    label: (ctx: any) => {
                                      const val = Number(ctx.raw);
                                      const pct = totalDebtRepaidAmount > 0 ? Math.round((val / totalDebtRepaidAmount) * 100) : 0;
                                      return `₹${val.toLocaleString('en-IN')} (${pct}%)`;
                                    }
                                  }
                                }
                              }
                            }}
                          />
                          <div
                            className="position-absolute top-50 start-50 translate-middle text-center pointer-events-none"
                            style={{ pointerEvents: 'none' }}
                          >
                            <div className="fs-9 text-dim">Debt Paid</div>
                            <div className="mono-font fw-bold fs-8 text-white">
                              {formatINR(totalDebtRepaidAmount)}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="col-12 col-sm-7">
                        <div className="d-flex flex-column gap-2" style={{ maxHeight: '175px', overflowY: 'auto' }}>
                          {debtCategoryStats.map(cat => (
                            <div key={cat.id} className="d-flex flex-column gap-1">
                              <div className="d-flex align-items-center justify-content-between fs-8">
                                <span className="text-light d-flex align-items-center gap-1.5 text-truncate" style={{ maxWidth: '140px' }}>
                                  <span>{cat.icon}</span>
                                  <span className="text-truncate">{cat.name}</span>
                                </span>
                                <span className="mono-font fw-semibold text-white">
                                  {formatINR(cat.amount)} <span className="text-dim fs-9">({cat.percentage}%)</span>
                                </span>
                              </div>
                              <div className="progress" style={{ height: '5px', background: 'rgba(255,255,255,0.06)' }}>
                                <div
                                  className="progress-bar rounded-pill"
                                  style={{ width: `${cat.percentage}%`, backgroundColor: cat.color }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right: Debt Repayment Bar Graph & Payment Log Strip */}
                  <div className="col-12 col-lg-7">
                    <div style={{ height: '165px' }}>
                      <Bar
                        data={{
                          labels: debtChronologicalData.map(d => formatDateIndian(d.date)),
                          datasets: [
                            {
                              label: 'Debt / EMI Repaid (₹)',
                              data: debtChronologicalData.map(d => d.amount),
                              backgroundColor: 'rgba(139, 92, 246, 0.78)',
                              hoverBackgroundColor: '#a855f7',
                              borderRadius: 6,
                              maxBarThickness: 42
                            }
                          ]
                        }}
                        options={{
                          responsive: true,
                          maintainAspectRatio: false,
                          plugins: {
                            legend: { display: false },
                            tooltip: {
                              backgroundColor: '#0f172a',
                              callbacks: {
                                label: (ctx: any) => `Repaid: ₹${Number(ctx.raw).toLocaleString('en-IN')}`,
                                afterLabel: (ctx: any) => {
                                  const item = debtChronologicalData[ctx.dataIndex];
                                  return item?.labels?.length ? item.labels.join(', ') : '';
                                }
                              }
                            }
                          },
                          scales: {
                            x: { grid: { display: false }, ticks: { color: '#94a3b8', font: { size: 10 } } },
                            y: {
                              grid: { color: 'rgba(255, 255, 255, 0.05)' },
                              ticks: {
                                color: '#94a3b8',
                                font: { size: 10 },
                                callback: (v: any) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`
                              }
                            }
                          }
                        }}
                      />
                    </div>
                    <div className="d-flex flex-wrap gap-1.5 mt-2">
                      {debtFilteredExpenses.slice(0, 4).map(dExp => (
                        <span
                          key={dExp.id}
                          className="px-2 py-0.5 rounded-pill fs-9 d-inline-flex align-items-center gap-1"
                          style={{ backgroundColor: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: '#E2E8F0' }}
                        >
                          <span>{dExp.categoryIcon || '💳'}</span>
                          <span className="text-truncate" style={{ maxWidth: '120px' }}>{dExp.description || dExp.categoryName}</span>
                          <strong className="mono-font" style={{ color: '#C4B5FD' }}>{formatAmount(dExp.amount)}</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-3 text-dim fs-8">
                  No Loan / Debt Repayment transactions recorded in the current filter. Mark categories like Loan EMI, Gold Loan Interest, or Credit Card Repayment under Manage Categories to track them here.
                </div>
              )}
            </div>
          </div>

          {/* Chart 3: Day-of-Week Velocity Distribution */}
          <div className="col-12 col-lg-12">
            <div
              className="glass-card p-3 p-md-4 rounded-4 h-100"
              style={{
                background: 'var(--ios-surface-card, #111827)',
                border: '1px solid var(--ios-border-hairline, #1F2937)'
              }}
            >
              <div className="d-flex align-items-center justify-content-between mb-3">
                <div className="d-flex align-items-center gap-2">
                  <div
                    className="rounded-3 d-flex align-items-center justify-content-center"
                    style={{ width: '32px', height: '32px', background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8' }}
                  >
                    <Clock size={16} />
                  </div>
                  <div>
                    <h6 className="text-white fw-bold mb-0">Day-of-Week Spend Velocity</h6>
                    <span className="text-dim fs-9">Aggregated outflow across Monday to Sunday</span>
                  </div>
                </div>
                <span className="badge-soft badge-soft-info fs-9">7 Days Distribution</span>
              </div>
              <div style={{ height: '200px' }}>
                <Bar data={dowChartData as any} options={dowChartOptions as any} />
              </div>
            </div>
          </div>

          {/* Chart 5: Cumulative Outflow Curve vs Linear Budget Benchmark */}
          {chronologicalDailyData.length > 1 && (
            <div className="col-12">
              <div
                className="glass-card p-3 p-md-4 rounded-4"
                style={{
                  background: 'var(--ios-surface-card, #111827)',
                  border: '1px solid var(--ios-border-hairline, #1F2937)'
                }}
              >
                <div className="d-flex align-items-center justify-content-between mb-3">
                  <div className="d-flex align-items-center gap-2">
                    <div
                      className="rounded-3 d-flex align-items-center justify-content-center"
                      style={{ width: '32px', height: '32px', background: 'rgba(16, 185, 129, 0.15)', color: '#10b981' }}
                    >
                      <TrendingUp size={16} />
                    </div>
                    <div>
                      <h6 className="text-white fw-bold mb-0">Cumulative Spending Trajectory vs Linear Benchmark</h6>
                      <span className="text-dim fs-9">Cumulative outflow pacing curve vs linear budget cap pace</span>
                    </div>
                  </div>
                  <span className="badge-soft badge-soft-success fs-9">Budget Trajectory</span>
                </div>
                <div style={{ height: '220px' }}>
                  <Line data={cumulativeChartData as any} options={cumulativeChartOptions as any} />
                </div>
              </div>
            </div>
          )}

          {/* Payment Method & Bank Distribution Strip */}
          <div className="col-12">
            <div
              className="p-3 rounded-4"
              style={{
                background: 'var(--ios-surface-card, #111827)',
                border: '1px solid var(--ios-border-hairline, #1F2937)'
              }}
            >
              <div className="row g-3 align-items-center">
                {/* Payment Mode Split */}
                <div className="col-12 col-md-6 border-end-md border-white border-opacity-10">
                  <div className="d-flex align-items-center justify-content-between mb-2">
                    <span className="text-dim fs-8 fw-semibold d-flex align-items-center gap-1">
                      <CreditCard size={13} /> Payment Mode Split
                    </span>
                    <span className="text-light fs-9">{paymentMethodStats.length} Modes</span>
                  </div>
                  {/* Segmented bar */}
                  <div className="progress mb-2 rounded-pill" style={{ height: '7px', background: 'rgba(255,255,255,0.06)' }}>
                    {paymentMethodStats.map((pm, i) => (
                      <div
                        key={pm.id}
                        className="progress-bar"
                        style={{
                          width: `${pm.percentage}%`,
                          backgroundColor: CATEGORY_COLORS[i % CATEGORY_COLORS.length]
                        }}
                        title={`${pm.name}: ${formatINR(pm.amount)} (${pm.percentage}%)`}
                      />
                    ))}
                  </div>
                  <div className="d-flex flex-wrap gap-2">
                    {paymentMethodStats.map((pm, i) => (
                      <span key={pm.id} className="badge-soft badge-soft-light fs-9 d-flex align-items-center gap-1">
                        <span
                          className="rounded-circle"
                          style={{
                            width: '6px',
                            height: '6px',
                            backgroundColor: CATEGORY_COLORS[i % CATEGORY_COLORS.length]
                          }}
                        />
                        <span>{pm.name}:</span>
                        <span className="text-white fw-bold mono-font">{formatINR(pm.amount)}</span>
                        <span className="text-dim">({pm.percentage}%)</span>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Bank Account Split */}
                <div className="col-12 col-md-6">
                  <div className="d-flex align-items-center justify-content-between mb-2">
                    <span className="text-dim fs-8 fw-semibold d-flex align-items-center gap-1">
                      <Landmark size={13} /> Bank / Wallet Distribution
                    </span>
                    <span className="text-light fs-9">{bankStats.length} Accounts</span>
                  </div>
                  <div className="d-flex flex-wrap gap-2">
                    {bankStats.map((bs, i) => (
                      <div
                        key={bs.name}
                        className="p-2 rounded-3 flex-grow-1"
                        style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
                      >
                        <div className="d-flex align-items-center justify-content-between fs-9 text-dim">
                          <span className="text-light fw-medium">{bs.name}</span>
                          <span className="mono-font">{bs.count} txns</span>
                        </div>
                        <div className="mono-font fw-bold fs-7 text-white mt-1">
                          {formatINR(bs.amount)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. VISUAL TRANSACTION FEED & LEDGER TABLE (Rendered in Hybrid and Ledger modes) */}
      {(viewMode === 'hybrid' || viewMode === 'ledger') && (
        <div
          className="glass-card p-3 p-md-4 rounded-4"
          style={{
            backgroundColor: 'var(--ios-surface-card, #111827)',
            borderColor: 'var(--ios-border-hairline, #1F2937)',
            boxShadow: 'var(--ios-card-shadow, none)'
          }}
        >
          {/* Subheader with Sorting & View Controls */}
          <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-2 mb-3 pb-2 border-bottom" style={{ borderColor: 'var(--ios-border-hairline, #1F2937)' }}>
            <div className="d-flex align-items-center gap-2">
              <h6 className="fw-bold mb-0" style={{ color: 'var(--ios-text-primary, #F8FAFC)' }}>Logged Transactions</h6>
              <span className="badge-soft badge-soft-light fs-8">
                {filteredExpenses.length} of {expenses.length} Records
              </span>
            </div>

            <div className="d-flex align-items-center gap-2">
              {/* Group By Date Toggle */}
              <button
                type="button"
                className={`btn btn-sm px-2.5 py-1 rounded-3 fs-8 d-flex align-items-center gap-1 ${
                  groupByDate
                    ? 'btn-info text-white'
                    : 'btn-outline-secondary text-dim border-secondary border-opacity-25'
                }`}
                onClick={() => setGroupByDate(!groupByDate)}
                title="Group expenses by date"
              >
                <Calendar size={13} />
                <span>{groupByDate ? 'Grouped by Day' : 'Group by Day'}</span>
              </button>

              {/* Sort Switcher */}
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary text-dim border-secondary border-opacity-25 px-2.5 py-1 rounded-3 fs-8 d-flex align-items-center gap-1"
                onClick={() => {
                  if (sortBy === 'date') {
                    setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                  } else {
                    setSortBy('date');
                    setSortOrder('desc');
                  }
                }}
              >
                <ArrowUpDown size={13} />
                <span>
                  {sortBy === 'date' ? (sortOrder === 'desc' ? 'Newest First' : 'Oldest First') : 'Sort by Date'}
                </span>
              </button>
            </div>
          </div>

          {/* MOBILE SWIPEABLE CARD VIEW (d-md-none) */}
          <div className="d-md-none d-flex flex-column gap-2 mb-3">
            {filteredExpenses.length > 0 && (
              <div className="d-flex align-items-center justify-content-between px-1 pb-0.5 text-dim" style={{ fontSize: '10px' }}>
                <span>Swipe right → Edit • Swipe left ← Delete</span>
                <span>Tap icon to switch category</span>
              </div>
            )}
            {filteredExpenses.length > 0 ? (
              groupByDate ? (
                groupedExpenses.map(grp => {
                  const rel = getRelativeDateHeader(grp.date);
                  return (
                    <div key={grp.date} className="d-flex flex-column gap-2 mb-2">
                      <div className="d-flex align-items-center justify-content-between px-2 pt-2 text-dim fs-8 border-top" style={{ borderColor: 'var(--ios-border-hairline, #1F2937)' }}>
                        <span className="fw-semibold d-flex align-items-center gap-1.5" style={{ color: 'var(--ios-text-secondary, #94A3B8)' }}>
                          {rel.badge && (
                            <span
                              className="px-2 py-0.5 rounded-pill fs-9 fw-bold"
                              style={{ backgroundColor: `${rel.color}22`, color: rel.color, border: `1px solid ${rel.color}44` }}
                            >
                              {rel.badge}
                            </span>
                          )}
                          <Calendar size={12} className="text-emerald" /> {rel.label}
                        </span>
                        <span className="mono-font fw-bold" style={{ color: 'var(--ios-status-success, #10B981)' }}>
                          {formatAmount(grp.total)} ({grp.items.length} txns)
                        </span>
                      </div>

                      {grp.items.map(exp => (
                        <SwipeableMobileExpenseCard
                          key={exp.id}
                          exp={exp}
                          isDebt={isDebtRecord(exp)}
                          isDuplicate={duplicateExpenseIds.has(exp.id)}
                          formattedAmount={formatAmount(exp.amount)}
                          onEdit={onEdit}
                          onDelete={handleDeleteWithUndo}
                          onQuickCat={setQuickCategoryExpense}
                        />
                      ))}
                    </div>
                  );
                })
              ) : (
                filteredExpenses.map(exp => (
                  <SwipeableMobileExpenseCard
                    key={exp.id}
                    exp={exp}
                    isDebt={isDebtRecord(exp)}
                    isDuplicate={duplicateExpenseIds.has(exp.id)}
                    formattedAmount={formatAmount(exp.amount)}
                    onEdit={onEdit}
                    onDelete={handleDeleteWithUndo}
                    onQuickCat={setQuickCategoryExpense}
                  />
                ))
              )
            ) : (
              <div className="text-center py-5 text-dim fs-8">
                No expense records found matching active filters.
              </div>
            )}
          </div>

          {/* DESKTOP LEDGER TABLE (d-none d-md-block) */}
          <div className="table-responsive d-none d-md-block">
            <table className="table table-dark table-hover align-middle mb-0" style={{ background: 'transparent' }}>
              <thead>
                <tr className="text-dim fs-8 text-uppercase" style={{ borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                  <th
                    style={{ cursor: 'pointer' }}
                    onClick={() => {
                      if (sortBy === 'date') setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                      else {
                        setSortBy('date');
                        setSortOrder('desc');
                      }
                    }}
                  >
                    <div className="d-flex align-items-center gap-1">
                      Date <ArrowUpDown size={12} />
                    </div>
                  </th>
                  <th>Category</th>
                  <th>Mode & Account</th>
                  <th>Description / Notes</th>
                  <th
                    className="text-end"
                    style={{ cursor: 'pointer' }}
                    onClick={() => {
                      if (sortBy === 'amount') setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                      else {
                        setSortBy('amount');
                        setSortOrder('desc');
                      }
                    }}
                  >
                    <div className="d-flex align-items-center justify-content-end gap-1">
                      Amount <ArrowUpDown size={12} />
                    </div>
                  </th>
                  <th className="text-center" style={{ width: '80px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredExpenses.length > 0 ? (
                  groupByDate ? (
                    groupedExpenses.map(grp => {
                      const rel = getRelativeDateHeader(grp.date);
                      return (
                        <React.Fragment key={grp.date}>
                          <tr style={{ background: 'rgba(16, 185, 129, 0.08)', borderTop: '2px solid rgba(16, 185, 129, 0.25)' }}>
                            <td colSpan={4} className="py-2 px-3 fw-bold text-white fs-8">
                              {rel.badge && (
                                <span
                                  className="px-2 py-0.5 rounded-pill fs-9 fw-bold me-2"
                                  style={{ backgroundColor: `${rel.color}22`, color: rel.color, border: `1px solid ${rel.color}44` }}
                                >
                                  {rel.badge}
                                </span>
                              )}
                              <span className="text-emerald me-1.5">📅</span> {rel.label}
                            </td>
                            <td className="text-end py-2 mono-font fw-bold text-emerald fs-7">
                              {formatAmount(grp.total)}
                            </td>
                            <td className="text-center py-2 text-dim fs-9">
                              {grp.items.length} txns
                            </td>
                          </tr>
                          {grp.items.map(exp => (
                            <tr key={exp.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                              <td className="mono-font fs-8 text-light ps-4">{formatDateIndian(exp.expenseDate)}</td>
                              <td>
                                <div className="d-flex flex-wrap align-items-center gap-1">
                                  <span className="badge-soft badge-soft-info">
                                    {exp.categoryIcon || '📦'} {exp.categoryName || 'Other'}
                                  </span>
                                  {isDebtRecord(exp) && (
                                    <span
                                      className="px-1.5 py-0 rounded-pill fw-bold text-nowrap"
                                      style={{
                                        fontSize: '10px',
                                        backgroundColor: 'rgba(139, 92, 246, 0.22)',
                                        color: '#C4B5FD',
                                        border: '1px solid rgba(139, 92, 246, 0.4)'
                                      }}
                                    >
                                      🏦 Debt/EMI
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td>
                                <div className="d-flex align-items-center gap-1.5">
                                  <span className="badge-soft badge-soft-light text-dim fs-8">
                                    {exp.paymentMethodName || 'UPI'}
                                  </span>
                                  {exp.bankName && (
                                    <span className="badge-soft badge-soft-light text-info fs-8">
                                      {exp.bankName}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="text-light fs-8">{exp.description || '—'}</td>
                              <td className="text-end mono-font fw-bold fs-7 text-white">
                                {formatAmount(exp.amount)}
                              </td>
                            <td className="text-center">
                              <div className="d-flex align-items-center justify-content-center gap-1">
                                {onEdit && (
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-link text-dim text-hover-info p-1"
                                    onClick={() => onEdit(exp)}
                                    title="Edit expense"
                                  >
                                    <Pencil size={15} />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="btn btn-sm btn-link text-dim text-hover-danger p-1"
                                  onClick={() => handleDeleteWithUndo(exp)}
                                  title="Delete expense"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </React.Fragment>
                    );
                  })
                  ) : (
                    filteredExpenses.map(exp => (
                      <tr key={exp.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                        <td className="mono-font fs-8 text-light">{formatDateIndian(exp.expenseDate)}</td>
                        <td>
                          <div className="d-flex flex-wrap align-items-center gap-1">
                            <span className="badge-soft badge-soft-info">
                              {exp.categoryIcon || '📦'} {exp.categoryName || 'Other'}
                            </span>
                            {isDebtRecord(exp) && (
                              <span
                                className="px-1.5 py-0 rounded-pill fw-bold text-nowrap"
                                style={{
                                  fontSize: '10px',
                                  backgroundColor: 'rgba(139, 92, 246, 0.22)',
                                  color: '#C4B5FD',
                                  border: '1px solid rgba(139, 92, 246, 0.4)'
                                }}
                              >
                                🏦 Debt/EMI
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          <div className="d-flex align-items-center gap-1.5">
                            <span className="badge-soft badge-soft-light text-dim fs-8">
                              {exp.paymentMethodName || 'UPI'}
                            </span>
                            {exp.bankName && (
                              <span className="badge-soft badge-soft-light text-info fs-8">
                                {exp.bankName}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="text-light fs-8">{exp.description || '—'}</td>
                        <td className="text-end mono-font fw-bold fs-7 text-white">
                          {formatAmount(exp.amount)}
                        </td>
                        <td className="text-center">
                          <div className="d-flex align-items-center justify-content-center gap-1">
                            {onEdit && (
                              <button
                                type="button"
                                className="btn btn-sm btn-link text-dim text-hover-info p-1"
                                onClick={() => onEdit(exp)}
                                title="Edit expense"
                              >
                                <Pencil size={15} />
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-sm btn-link text-dim text-hover-danger p-1"
                              onClick={() => handleDeleteWithUndo(exp)}
                              title="Delete expense"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )
                ) : (
                  <tr>
                    <td colSpan={6} className="text-center py-5 text-dim">
                      No expense records found matching filter criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 1-Tap Inline Category Switch Bottom Sheet (Rendered via Portal above Header & Dock) */}
      {quickCategoryExpense && typeof document !== 'undefined' && createPortal(
        <div
          className="ios-modal-backdrop"
          style={{ zIndex: 9999 }}
          onClick={() => setQuickCategoryExpense(null)}
        >
          <div
            className="ios-modal-sheet d-flex flex-column"
            style={{
              transform: quickCatSheetDismiss.dragY > 0 ? `translateY(${quickCatSheetDismiss.dragY}px)` : undefined,
              transition: quickCatSheetDismiss.isDragging ? 'none' : undefined
            }}
            onClick={e => e.stopPropagation()}
          >
            <div {...quickCatSheetDismiss.handleTouchProps} className="flex-shrink-0">
              <div className="ios-grab-handle" />
              <div className="d-flex align-items-center justify-content-between mb-2 pb-2 border-bottom border-white border-opacity-10">
                <div>
                  <h6 className="text-white fw-bold mb-0 fs-8">1-Tap Category Switch</h6>
                  <span className="text-dim fs-9">
                    {quickCategoryExpense.description || 'Expense'} • ₹{quickCategoryExpense.amount}
                  </span>
                </div>
                <button
                  type="button"
                  className="d-flex align-items-center justify-content-center rounded-full border-0 text-dim cursor-pointer"
                  style={{ width: '38px', height: '38px', backgroundColor: 'rgba(255,255,255,0.08)' }}
                  onClick={() => setQuickCategoryExpense(null)}
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="d-flex flex-wrap gap-1.5 overflow-y-auto no-scrollbar py-2" style={{ maxHeight: '55vh' }}>
              {categories.filter(c => c.isActive !== false).map(cat => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    if (onEdit) {
                      onEdit({
                        ...quickCategoryExpense,
                        categoryId: cat.id,
                        categoryName: cat.name,
                        categoryIcon: cat.icon
                      });
                    }
                    setQuickCategoryExpense(null);
                  }}
                  className={`btn btn-sm d-flex align-items-center gap-1.5 px-2.5 py-2 rounded-3 fs-8 border-0 transition ${
                    quickCategoryExpense.categoryId === cat.id ? 'bg-primary text-white fw-bold' : 'text-light'
                  }`}
                  style={{
                    backgroundColor: quickCategoryExpense.categoryId === cat.id ? '#3b82f6' : 'rgba(255, 255, 255, 0.07)'
                  }}
                >
                  <span>{cat.icon || '🏷️'}</span>
                  <span>{cat.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Native Mobile Bottom-Sheet Filter Menu (Rendered via Portal above Header & Dock) */}
      {isFilterMenuOpen && typeof document !== 'undefined' && createPortal(
        <div className="ios-modal-backdrop" style={{ zIndex: 9999 }} onClick={() => setIsFilterMenuOpen(false)}>
          <div
            className="ios-modal-sheet d-flex flex-column"
            style={{
              borderColor: 'var(--ios-border-highlight, rgba(255, 255, 255, 0.1))',
              transform: filterSheetDismiss.dragY > 0 ? `translateY(${filterSheetDismiss.dragY}px)` : undefined,
              transition: filterSheetDismiss.isDragging ? 'none' : undefined
            }}
            onClick={e => e.stopPropagation()}
          >
            {/* Swipe-down Handle + Header */}
            <div {...filterSheetDismiss.handleTouchProps} className="flex-shrink-0">
              <div className="ios-grab-handle" />

              <div className="d-flex justify-content-between align-items-center pb-2.5 mb-2 border-bottom border-white border-opacity-10">
                <div className="d-flex align-items-center gap-2.5">
                  <div
                    className="d-flex align-items-center justify-content-center rounded-3 text-white"
                    style={{ width: '36px', height: '36px', background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)' }}
                  >
                    <SlidersHorizontal size={18} />
                  </div>
                  <div>
                    <h6 className="fw-bold text-white mb-0" style={{ fontSize: '16px' }}>Filter &amp; Sort</h6>
                    <span className="text-dim fs-9">Select options and tap Apply</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="d-flex align-items-center justify-content-center rounded-full border-0 text-dim cursor-pointer"
                  style={{ width: '40px', height: '40px', backgroundColor: 'rgba(255,255,255,0.08)' }}
                  onClick={() => setIsFilterMenuOpen(false)}
                  aria-label="Close Filter Menu"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Scrollable Filter Controls */}
            <div
              className="overflow-y-auto flex-grow-1 pe-1 d-flex flex-column gap-3.5 no-scrollbar"
              style={{ minHeight: 0, flex: '1 1 auto', paddingTop: '6px', paddingBottom: '12px', WebkitOverflowScrolling: 'touch' }}
            >
              {/* 1. Transaction Type */}
              <div>
                <div className="text-dim fs-9 fw-bold text-uppercase mb-2">Transaction Type</div>
                <div className="d-flex flex-wrap gap-2">
                  {[
                    { id: 'all', label: 'All Outflows' },
                    { id: 'daily', label: `🛒 Daily Spends (${expenses.filter(e => e.isActive && !isDebtRecord(e)).length})` },
                    { id: 'debt', label: `🏦 Loan & Debt (${expenses.filter(e => e.isActive && isDebtRecord(e)).length})` }
                  ].map(item => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setDraftRecordNature(item.id as any)}
                      className={`ios-chip py-1.5 px-3 fs-8 fw-semibold ${draftRecordNature === item.id ? 'active' : ''}`}
                      style={
                        draftRecordNature === item.id && item.id === 'debt'
                          ? { backgroundColor: 'rgba(139, 92, 246, 0.25)', borderColor: '#8B5CF6', color: '#DDD6FE' }
                          : undefined
                      }
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Time Period Presets */}
              <div>
                <div className="text-dim fs-9 fw-bold text-uppercase mb-2">Time Period &amp; Quick Presets</div>
                <div className="d-flex flex-wrap gap-2 mb-2.5">
                  {[
                    { id: 'all', label: 'All Time' },
                    { id: 'today', label: 'Today' },
                    { id: 'yesterday', label: 'Yesterday' },
                    { id: 'weekend', label: 'Weekend' },
                    { id: '7days', label: 'Last 7 Days' },
                    { id: 'salaryCycle', label: 'Salary Cycle' },
                    { id: 'thisMonth', label: 'This Month' },
                    { id: 'highTicket', label: '💎 ≥ ₹500' }
                  ].map(p => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyDraftPreset(p.id as any)}
                      className={`ios-chip py-1.5 px-3 fs-8 ${draftPreset === p.id ? 'active' : ''}`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                {/* Custom Date Range: 2-Column Clean Mobile Grid (Always Visible on iPhone/Android) */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                    gap: '10px',
                    width: '100%'
                  }}
                >
                  <div>
                    <div className="text-dim mb-1" style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase' }}>
                      From Date
                    </div>
                    <div
                      className="position-relative d-flex align-items-center gap-2 px-2.5 rounded-2xl border"
                      style={{
                        minHeight: '44px',
                        backgroundColor: 'var(--ios-surface-subtle, #1E293B)',
                        borderColor: draftStartDate ? 'rgba(99, 102, 241, 0.6)' : 'var(--ios-border-hairline, #1F2937)'
                      }}
                    >
                      <Calendar size={14} className="text-emerald flex-shrink-0" />
                      <span
                        className="fs-8 fw-semibold text-truncate"
                        style={{ color: draftStartDate ? 'var(--ios-text-primary, #F8FAFC)' : 'var(--ios-text-muted, #94A3B8)' }}
                      >
                        {draftStartDate ? formatDateIndian(draftStartDate) : 'Select date'}
                      </span>
                      <input
                        type="date"
                        value={draftStartDate}
                        onChange={e => { setDraftStartDate(e.target.value); setDraftPreset('custom'); }}
                        aria-label="Start Date"
                        style={{
                          position: 'absolute',
                          inset: 0,
                          width: '100%',
                          height: '100%',
                          opacity: 0,
                          cursor: 'pointer'
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="text-dim mb-1" style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase' }}>
                      To Date
                    </div>
                    <div
                      className="position-relative d-flex align-items-center gap-2 px-2.5 rounded-2xl border"
                      style={{
                        minHeight: '44px',
                        backgroundColor: 'var(--ios-surface-subtle, #1E293B)',
                        borderColor: draftEndDate ? 'rgba(99, 102, 241, 0.6)' : 'var(--ios-border-hairline, #1F2937)'
                      }}
                    >
                      <Calendar size={14} className="text-emerald flex-shrink-0" />
                      <span
                        className="fs-8 fw-semibold text-truncate"
                        style={{ color: draftEndDate ? 'var(--ios-text-primary, #F8FAFC)' : 'var(--ios-text-muted, #94A3B8)' }}
                      >
                        {draftEndDate ? formatDateIndian(draftEndDate) : 'Select date'}
                      </span>
                      <input
                        type="date"
                        value={draftEndDate}
                        onChange={e => { setDraftEndDate(e.target.value); setDraftPreset('custom'); }}
                        aria-label="End Date"
                        style={{
                          position: 'absolute',
                          inset: 0,
                          width: '100%',
                          height: '100%',
                          opacity: 0,
                          cursor: 'pointer'
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Category Pills */}
              <div>
                <div className="text-dim fs-9 fw-bold text-uppercase mb-2">Category</div>
                <div className="d-flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDraftCat('all')}
                    className={`ios-chip py-1 px-2.5 fs-8 ${draftCat === 'all' ? 'active' : ''}`}
                  >
                    All Categories
                  </button>
                  {categories.map(c => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setDraftCat(String(c.id))}
                      className={`ios-chip py-1 px-2.5 fs-8 ${draftCat === String(c.id) ? 'active' : ''}`}
                    >
                      {c.icon} {c.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* 4. Payment Mode */}
              <div>
                <div className="text-dim fs-9 fw-bold text-uppercase mb-2">Payment Mode</div>
                <div className="d-flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDraftPaymentMethod('all')}
                    className={`ios-chip py-1 px-2.5 fs-8 ${draftPaymentMethod === 'all' ? 'active' : ''}`}
                  >
                    All Modes
                  </button>
                  {paymentMethods.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setDraftPaymentMethod(String(p.id))}
                      className={`ios-chip py-1 px-2.5 fs-8 ${draftPaymentMethod === String(p.id) ? 'active' : ''}`}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* 5. Bank Account */}
              <div>
                <div className="text-dim fs-9 fw-bold text-uppercase mb-2">Bank / Wallet Account</div>
                <div className="d-flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDraftBank('all')}
                    className={`ios-chip py-1 px-2.5 fs-8 ${draftBank === 'all' ? 'active' : ''}`}
                  >
                    All Accounts
                  </button>
                  {bankAccounts.map(b => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setDraftBank(b.bankName)}
                      className={`ios-chip py-1 px-2.5 fs-8 ${draftBank.toLowerCase() === b.bankName.toLowerCase() ? 'active' : ''}`}
                    >
                      🏛️ {b.bankName}
                    </button>
                  ))}
                </div>
              </div>

              {/* 6. Sort Order */}
              <div>
                <div className="text-dim fs-9 fw-bold text-uppercase mb-2">Sort Order</div>
                <div className="d-flex flex-wrap gap-1.5">
                  {[
                    { by: 'date', order: 'desc', label: 'Newest First' },
                    { by: 'date', order: 'asc', label: 'Oldest First' },
                    { by: 'amount', order: 'desc', label: 'Highest Amount' },
                    { by: 'amount', order: 'asc', label: 'Lowest Amount' }
                  ].map(s => {
                    const isSelected = draftSortBy === s.by && draftSortOrder === s.order;
                    return (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => { setDraftSortBy(s.by as any); setDraftSortOrder(s.order as any); }}
                        className={`ios-chip py-1 px-2.5 fs-8 ${isSelected ? 'active' : ''}`}
                      >
                        {s.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Sticky Bottom Footer: Clear & Apply Buttons */}
            <div className="d-flex align-items-center gap-2.5 pt-3 mt-2 border-top border-white border-opacity-10 flex-shrink-0">
              <button
                type="button"
                onClick={handleClearDraftFilters}
                className="btn btn-outline-secondary fw-bold rounded-2xl d-flex align-items-center justify-content-center gap-1.5"
                style={{ height: '48px', flex: '0 0 36%', fontSize: '14px' }}
              >
                <RotateCcw size={15} />
                <span>Clear</span>
              </button>
              <button
                type="button"
                onClick={handleApplyFilterMenu}
                className="btn btn-success fw-bold text-white border-0 rounded-2xl d-flex align-items-center justify-content-center gap-1.5 shadow-lg flex-grow-1"
                style={{
                  height: '48px',
                  fontSize: '15px',
                  background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                  boxShadow: '0 4px 16px rgba(16, 185, 129, 0.35)'
                }}
              >
                <Check size={17} />
                <span>Apply ({draftMatchingCount})</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* 5-Second Undo on Delete Floating Snackbar */}
      {undoToastVisible && deletedExpenseBackup && (
        <div
          className="position-fixed start-50 translate-middle-x d-flex align-items-center justify-content-between gap-3 p-3 rounded-4 shadow-lg border"
          style={{
            bottom: '80px',
            backgroundColor: '#0f172a',
            borderColor: 'rgba(244, 63, 94, 0.4)',
            zIndex: 1080,
            minWidth: '320px',
            maxWidth: '92vw',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.6)'
          }}
        >
          <div className="d-flex align-items-center gap-2 overflow-hidden">
            <Trash2 size={16} className="text-danger flex-shrink-0" />
            <span className="text-white fs-8 text-truncate">
              Deleted <strong>{deletedExpenseBackup.description || deletedExpenseBackup.categoryName}</strong> (₹{deletedExpenseBackup.amount})
            </span>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-primary rounded-pill px-3 py-1 fs-8 fw-bold flex-shrink-0"
            onClick={handleRestoreExpense}
          >
            Undo
          </button>
        </div>
      )}
    </div>
  );
};
