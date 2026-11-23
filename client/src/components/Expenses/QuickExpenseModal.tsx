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
  Pencil,
  Search,
  ChevronDown,
  Mic,
  MicOff,
  ListPlus,
  Sparkles
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { haptics } from '../../utils/haptics';
import {
  predictCategory,
  parseBulkExpenseText,
  ParsedBulkExpense
} from '../../services/smartCategorizer';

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

  // Mode: 'single' | 'bulk'
  const [modalMode, setModalMode] = useState<'single' | 'bulk'>('single');
  const [bulkText, setBulkText] = useState('');
  const [parsedBulkItems, setParsedBulkItems] = useState<ParsedBulkExpense[]>([]);

  // Searchable Category Dropdown state
  const [isCatDropdownOpen, setIsCatDropdownOpen] = useState(false);
  const [catSearch, setCatSearch] = useState('');
  const catDropdownRef = useRef<HTMLDivElement>(null);
  const catSearchInputRef = useRef<HTMLInputElement>(null);

  // Auto-detected category feedback
  const [autoDetectedCat, setAutoDetectedCat] = useState<string | null>(null);

  // Voice speech-to-expense recognition
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  const amountInputRef = useRef<HTMLInputElement>(null);

  // Active categories only
  const activeCategories = categories.filter(c => c.isActive !== false);
  const filteredCategories = activeCategories.filter(c =>
    c.name.toLowerCase().includes(catSearch.toLowerCase())
  );

  // Parse bulk text in real-time
  useEffect(() => {
    if (bulkText.trim()) {
      const parsed = parseBulkExpenseText(bulkText, activeCategories, selectedCategoryId);
      setParsedBulkItems(parsed);
    } else {
      setParsedBulkItems([]);
    }
  }, [bulkText, activeCategories]);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (catDropdownRef.current && !catDropdownRef.current.contains(e.target as Node)) {
        setIsCatDropdownOpen(false);
      }
    };
    if (isCatDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      setTimeout(() => catSearchInputRef.current?.focus(), 50);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isCatDropdownOpen]);

  const startVoiceRecognition = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Voice recognition is not supported on this browser. Try Chrome or Safari.');
      return;
    }

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-IN';

      recognition.onstart = () => {
        setIsListening(true);
        haptics.light();
      };

      recognition.onresult = (event: any) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) {
          const numMatch = transcript.match(/\b(\d+(?:\.\d+)?)\b/);
          if (numMatch) {
            setAmount(numMatch[1]);
          }
          const cleanedNote = transcript
            .replace(/\b(\d+(?:\.\d+)?)\b/g, '')
            .replace(/\b(rupees|rupee|rs|inr|for|amount)\b/gi, '')
            .trim();
          if (cleanedNote) {
            const formatted = cleanedNote.charAt(0).toUpperCase() + cleanedNote.slice(1);
            setDescription(formatted);
            const predicted = predictCategory(formatted, activeCategories);
            if (predicted) {
              setSelectedCategoryId(predicted.category.id);
              setAutoDetectedCat(predicted.category.name);
            }
          }
          haptics.success();
        }
      };

      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);

      recognitionRef.current = recognition;
      recognition.start();
    } catch (e) {
      setIsListening(false);
    }
  };

  const handleDescriptionChange = (val: string) => {
    setDescription(val);
    if (val.trim().length >= 2) {
      const match = predictCategory(val, activeCategories);
      if (match && match.confidence >= 60) {
        if (selectedCategoryId !== match.category.id) {
          setSelectedCategoryId(match.category.id);
          setAutoDetectedCat(match.category.name);
          haptics.light();
        }
      } else {
        setAutoDetectedCat(null);
      }
    } else {
      setAutoDetectedCat(null);
    }
  };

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

  const bulkTotalAmount = parsedBulkItems.reduce((acc, item) => acc + item.amount, 0);

  const handleBulkSubmit = async () => {
    if (parsedBulkItems.length === 0) return;
    setIsSubmitting(true);
    haptics.medium();
    let count = 0;
    for (const item of parsedBulkItems) {
      const ok = await onSubmit({
        amount: item.amount,
        categoryId: item.categoryId,
        paymentMethodId: selectedPaymentMethodId,
        bankAccountId: selectedBankId,
        expenseDate,
        description: item.description
      });
      if (ok) count++;
    }
    setIsSubmitting(false);
    if (count > 0) {
      haptics.success();
      try {
        confetti({
          particleCount: 45,
          spread: 75,
          origin: { y: 0.6 }
        });
      } catch (err) {}
      setBulkText('');
      setParsedBulkItems([]);
      onClose();
    }
  };

  return (
    <div className="ios-modal-backdrop" onClick={onClose}>
      <div
        className="ios-modal-sheet d-flex flex-column"
        onClick={e => e.stopPropagation()}
        style={{
          maxWidth: '460px',
          maxHeight: 'min(94vh, 600px)',
          height: 'auto',
          display: 'flex',
          flexDirection: 'column',
          padding: '12px 16px 14px'
        }}
      >
        <div className="ios-grab-handle flex-shrink-0" />

        {/* Modal Header */}
        <div className="d-flex justify-content-between align-items-center mb-2 flex-shrink-0">
          <div className="d-flex align-items-center gap-2">
            <div
              className="d-flex align-items-center justify-content-center text-white fw-bold rounded-3 shadow-sm"
              style={{
                width: '32px',
                height: '32px',
                background: isEditMode
                  ? 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)'
                  : 'linear-gradient(135deg, #30d158 0%, #249d42 100%)'
              }}
            >
              {isEditMode ? <Pencil size={16} /> : <Zap size={16} />}
            </div>
            <div>
              <div className="d-flex align-items-center gap-1.5">
                <h6 className="text-white fw-bold mb-0 fs-7">
                  {isEditMode ? 'Edit Expense Record' : 'Log Daily Expense'}
                </h6>
                {isEditMode && (
                  <span className="badge-soft badge-soft-info py-0 px-1.5 fs-8">
                    #{expenseToEdit?.id}
                  </span>
                )}
              </div>
              <span className="text-dim fs-8" style={{ fontSize: '11px' }}>
                {isEditMode ? 'Modify amount, category or account' : 'Instant deduction & ledger sync'}
              </span>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-link text-dim p-1"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Segmented Mode Tabs: Single Expense vs Bulk Paste */}
        {!isEditMode && (
          <div
            className="d-flex p-1 mb-2 rounded-3"
            style={{ background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255, 255, 255, 0.08)' }}
          >
            <button
              type="button"
              className={`btn btn-sm flex-fill rounded-2 fw-bold fs-8 py-1 ${
                modalMode === 'single' ? 'btn-light text-dark shadow-sm' : 'text-dim'
              }`}
              onClick={() => {
                setModalMode('single');
                haptics.light();
              }}
            >
              <Zap size={13} className="me-1 text-emerald" /> Single Expense
            </button>
            <button
              type="button"
              className={`btn btn-sm flex-fill rounded-2 fw-bold fs-8 py-1 ${
                modalMode === 'bulk' ? 'btn-light text-dark shadow-sm' : 'text-dim'
              }`}
              onClick={() => {
                setModalMode('bulk');
                haptics.light();
              }}
            >
              <ListPlus size={13} className="me-1 text-info" /> 📋 Quick Paste (Bulk)
            </button>
          </div>
        )}

        {/* BULK PASTE MODE */}
        {modalMode === 'bulk' && !isEditMode ? (
          <div className="d-flex flex-column flex-grow-1 overflow-hidden" style={{ minHeight: 0 }}>
            <div className="overflow-y-auto pe-1 flex-grow-1 no-scrollbar" style={{ minHeight: 0 }}>
              {/* Date Bar */}
              <div className="glass-card p-2 mb-2 d-flex align-items-center justify-content-between gap-2">
                <div className="d-flex align-items-center gap-1.5 flex-grow-1">
                  <Calendar size={14} className="text-emerald flex-shrink-0" />
                  <input
                    type="date"
                    className="form-control form-control-sm form-control-custom mono-font fs-8 py-0.5 border-0 bg-transparent text-white"
                    style={{ minWidth: '125px', outline: 'none', boxShadow: 'none' }}
                    value={expenseDate}
                    onChange={e => setExpenseDate(e.target.value)}
                    max={new Date().toISOString().split('T')[0]}
                    required
                  />
                </div>
                <div className="d-flex gap-1 flex-shrink-0">
                  <button
                    type="button"
                    className={`ios-chip py-0.5 px-2 fs-8 text-nowrap ${isToday ? 'active' : ''}`}
                    onClick={() => { setDateToday(); haptics.light(); }}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    className={`ios-chip py-0.5 px-2 fs-8 text-nowrap ${isYesterday ? 'active' : ''}`}
                    onClick={() => { setDateYesterday(); haptics.light(); }}
                  >
                    Y'day
                  </button>
                </div>
              </div>

              {/* Paste Text Area */}
              <div className="glass-card p-2.5 mb-2">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <span className="text-dim fs-8 fw-bold text-uppercase">Paste Daily Spend Notes</span>
                  <span
                    className="badge rounded-pill px-2 py-0.5 fs-8 d-flex align-items-center gap-1"
                    style={{ background: 'rgba(16, 185, 129, 0.2)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.35)' }}
                  >
                    <Sparkles size={11} /> Auto-detects Categories
                  </span>
                </div>
                <textarea
                  className="ios-input fs-8 p-2 rounded-3 w-100 mono-font text-white"
                  rows={4}
                  placeholder={`Paste lines like:\n17 - curd\n10 - lemon & coriander\n10 - Banana\n70 - Coconut water\nSpotify - 119`}
                  value={bulkText}
                  onChange={e => setBulkText(e.target.value)}
                  style={{ resize: 'none', background: 'rgba(0,0,0,0.35)', border: '1px solid rgba(255,255,255,0.1)' }}
                />
              </div>

              {/* Bank Account Selector for Bulk */}
              <div className="glass-card p-2 mb-2">
                <span className="text-dim fs-8 fw-bold text-uppercase d-block mb-1">Deduct From Account</span>
                <div className="d-flex gap-1 overflow-x-auto no-scrollbar">
                  {bankAccounts.map(acc => {
                    const isSelected = selectedBankId === acc.id;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        className={`btn btn-sm rounded-3 py-1 px-2 fs-8 d-flex align-items-center gap-1 text-nowrap ${
                          isSelected ? 'btn-success fw-bold text-white' : 'btn-outline-secondary text-light'
                        }`}
                        onClick={() => { setSelectedBankId(acc.id); haptics.light(); }}
                      >
                        <Building2 size={11} />
                        <span>{acc.bankName}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Parsed Items Live Preview */}
              {parsedBulkItems.length > 0 && (
                <div className="glass-card p-2.5 mb-2">
                  <div className="d-flex justify-content-between align-items-center mb-1.5">
                    <span className="text-dim fs-8 fw-bold text-uppercase">
                      Detected Items ({parsedBulkItems.length})
                    </span>
                    <span className="text-emerald fw-bold mono-font fs-7">
                      Total: {formatINR(bulkTotalAmount)}
                    </span>
                  </div>
                  <div className="d-flex flex-column gap-1" style={{ maxHeight: '160px', overflowY: 'auto' }}>
                    {parsedBulkItems.map(item => (
                      <div
                        key={item.id}
                        className="d-flex align-items-center justify-content-between p-1.5 rounded-2 bg-white bg-opacity-5 fs-8"
                      >
                        <div className="d-flex align-items-center gap-1.5 text-truncate" style={{ maxWidth: '65%' }}>
                          <span>{item.categoryIcon}</span>
                          <span className="text-white fw-semibold text-truncate">{item.description}</span>
                          <span className="badge-soft badge-soft-info py-0 px-1 text-nowrap" style={{ fontSize: '9px' }}>
                            {item.categoryName}
                          </span>
                        </div>
                        <span className="mono-font fw-bold text-emerald text-nowrap">
                          {formatINR(item.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Bulk Sticky Action Footer */}
            <div
              className="pt-1 border-top border-white border-opacity-10 mt-auto flex-shrink-0"
              style={{ paddingBottom: 'max(6px, env(safe-area-inset-bottom, 6px))' }}
            >
              <button
                type="button"
                className="btn btn-success btn-lg w-100 py-2 fw-bold rounded-4 d-flex align-items-center justify-content-center gap-2 shadow-lg"
                style={{
                  background: 'linear-gradient(135deg, #30d158 0%, #249d42 100%)',
                  border: 'none',
                  boxShadow: '0 4px 16px rgba(48, 209, 88, 0.4)',
                  fontSize: '13px'
                }}
                onClick={handleBulkSubmit}
                disabled={isSubmitting || parsedBulkItems.length === 0}
              >
                <Check size={16} />
                <span>
                  {isSubmitting
                    ? 'Logging Expenses...'
                    : parsedBulkItems.length > 0
                    ? `Log All ${parsedBulkItems.length} Expenses (${formatINR(bulkTotalAmount)})`
                    : 'Paste text above to log'}
                </span>
              </button>
            </div>
          </div>
        ) : (
          /* SINGLE EXPENSE FORM */
          <form onSubmit={handleSubmit} className="d-flex flex-column flex-grow-1 overflow-hidden" style={{ minHeight: 0 }}>
            <div className="overflow-y-auto pe-1 flex-grow-1 no-scrollbar" style={{ minHeight: 0 }}>
              {/* 1. Date Bar at Top (Mobile First) */}
              <div className="glass-card p-2 mb-2 d-flex align-items-center justify-content-between gap-2">
                <div className="d-flex align-items-center gap-1.5 flex-grow-1">
                  <Calendar size={14} className="text-emerald flex-shrink-0" />
                  <input
                    type="date"
                    className="form-control form-control-sm form-control-custom mono-font fs-8 py-0.5 border-0 bg-transparent text-white"
                    style={{ minWidth: '125px', outline: 'none', boxShadow: 'none' }}
                    value={expenseDate}
                    onChange={e => setExpenseDate(e.target.value)}
                    max={new Date().toISOString().split('T')[0]}
                    required
                  />
                </div>
                <div className="d-flex gap-1 flex-shrink-0">
                  <button
                    type="button"
                    className={`ios-chip py-0.5 px-2 fs-8 text-nowrap ${isToday ? 'active' : ''}`}
                    onClick={() => { setDateToday(); haptics.light(); }}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    className={`ios-chip py-0.5 px-2 fs-8 text-nowrap ${isYesterday ? 'active' : ''}`}
                    onClick={() => { setDateYesterday(); haptics.light(); }}
                  >
                    Y'day
                  </button>
                </div>
              </div>

              {/* Quick Presets (Only in Add mode when empty) */}
              {!isEditMode && !amount && (
                <div className="d-flex align-items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 mb-2">
                  {presets.map(p => (
                    <button
                      key={p.label}
                      type="button"
                      className="ios-chip text-nowrap flex-shrink-0 py-0.5 px-2 fs-8"
                      onClick={() => { handlePreset(p.amount, p.cat, p.desc); haptics.light(); }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Amount Section (Compact) */}
              <div className="glass-card p-2 mb-2 text-center position-relative">
                <div className="d-flex justify-content-between align-items-center mb-0.5">
                  <span className="text-dim fs-8 fw-bold text-uppercase">Amount (₹)</span>
                  {amount && (
                    <button
                      type="button"
                      className="btn btn-sm btn-link text-dim p-0 text-decoration-none fs-8 fw-semibold"
                      onClick={() => { setAmount(''); haptics.light(); }}
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="d-flex align-items-center justify-content-center py-0.5">
                  <span
                    className="mono-font fw-bold text-emerald"
                    style={{ fontSize: '2rem', marginRight: '4px', lineHeight: 1 }}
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
                      fontSize: '2rem',
                      outline: 'none',
                      boxShadow: 'none',
                      letterSpacing: '-0.02em',
                      width: amount ? `${Math.max(2, amount.length + 0.3)}ch` : '3ch',
                      maxWidth: '200px',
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
                  <button type="button" className="ios-chip py-0.5 px-2 fs-8" onClick={() => { addAmount(50); haptics.light(); }}>
                    +₹50
                  </button>
                  <button type="button" className="ios-chip py-0.5 px-2 fs-8" onClick={() => { addAmount(100); haptics.light(); }}>
                    +₹100
                  </button>
                  <button type="button" className="ios-chip py-0.5 px-2 fs-8" onClick={() => { addAmount(500); haptics.light(); }}>
                    +₹500
                  </button>
                </div>
              </div>

              {/* Note / Description Input with Speech-to-Text & Auto-Categorization */}
              <div className="glass-card p-2 mb-2">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <span className="text-dim fs-8 fw-bold text-uppercase">Description / Note</span>
                  {autoDetectedCat && (
                    <span
                      className="badge rounded-pill px-2 py-0.5 fs-8 d-flex align-items-center gap-1 animate-fadeIn"
                      style={{ background: 'rgba(16, 185, 129, 0.2)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.35)' }}
                    >
                      <Sparkles size={11} /> Auto: {autoDetectedCat}
                    </span>
                  )}
                </div>
                <div className="d-flex align-items-center gap-1.5">
                  <input
                    type="text"
                    className="form-control form-control-sm form-control-custom fs-8 py-1 flex-grow-1"
                    placeholder="Description (e.g. Swiggy, tea, petrol, curd)"
                    value={description}
                    onChange={e => handleDescriptionChange(e.target.value)}
                  />
                  <button
                    type="button"
                    className={`btn btn-sm rounded-3 py-1 px-2 d-flex align-items-center gap-1 ${
                      isListening ? 'btn-danger text-white' : 'btn-outline-secondary text-dim'
                    }`}
                    onClick={startVoiceRecognition}
                    title={isListening ? 'Listening... speak amount & note' : 'Voice input (Speech to expense)'}
                    style={{ minHeight: '32px' }}
                  >
                    {isListening ? <MicOff size={14} className="spin-animation" /> : <Mic size={14} className="text-emerald" />}
                    <span className="fs-8 d-none d-sm-inline">{isListening ? 'Listening' : 'Voice'}</span>
                  </button>
                </div>
              </div>

              {/* Searchable Category Dropdown (Compact, Non-scrollable) */}
              <div className="glass-card p-2 mb-2 position-relative" ref={catDropdownRef}>
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <span className="text-dim fs-8 fw-bold text-uppercase">Category</span>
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

                {/* Dropdown Trigger */}
                <div
                  className="d-flex align-items-center justify-content-between p-2 rounded-3 bg-white bg-opacity-5 border border-white border-opacity-10 cursor-pointer"
                  style={{ cursor: 'pointer' }}
                  onClick={() => { setIsCatDropdownOpen(!isCatDropdownOpen); haptics.light(); }}
                >
                  <div className="d-flex align-items-center gap-2">
                    <span className="fs-6">{selectedCategory?.icon || '📁'}</span>
                    <span className="text-white fw-bold fs-7">{selectedCategory?.name || 'Select Category'}</span>
                  </div>
                  <div className="d-flex align-items-center gap-1 text-dim fs-8">
                    <span>Search</span>
                    <ChevronDown size={14} style={{ transform: isCatDropdownOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                  </div>
                </div>

                {/* Popover Dropdown with Search */}
                {isCatDropdownOpen && (
                  <div
                    className="position-absolute start-0 end-0 mt-1 p-2 rounded-3 shadow-lg"
                    style={{
                      zIndex: 1060,
                      background: '#0d1322',
                      border: '1px solid rgba(255, 255, 255, 0.18)',
                      backdropFilter: 'blur(20px)',
                      boxShadow: '0 10px 30px rgba(0, 0, 0, 0.85)'
                    }}
                  >
                    <div className="d-flex align-items-center gap-2 px-2 py-1 mb-1.5 rounded-2 bg-black bg-opacity-40 border border-white border-opacity-10">
                      <Search size={13} className="text-emerald flex-shrink-0" />
                      <input
                        ref={catSearchInputRef}
                        type="text"
                        className="border-0 bg-transparent text-white fs-8 w-100 outline-none"
                        style={{ outline: 'none', boxShadow: 'none' }}
                        placeholder="Type to filter categories..."
                        value={catSearch}
                        onChange={e => setCatSearch(e.target.value)}
                        onClick={e => e.stopPropagation()}
                      />
                      {catSearch && (
                        <button
                          type="button"
                          className="btn btn-sm btn-link text-dim p-0"
                          onClick={e => {
                            e.stopPropagation();
                            setCatSearch('');
                          }}
                        >
                          <X size={12} />
                        </button>
                      )}
                    </div>

                    <div className="d-flex flex-column gap-1 overflow-y-auto no-scrollbar" style={{ maxHeight: '150px' }}>
                      {filteredCategories.length === 0 ? (
                        <div className="text-dim fs-8 p-2 text-center">No categories matching "{catSearch}"</div>
                      ) : (
                        filteredCategories.map(cat => {
                          const isSelected = selectedCategoryId === cat.id;
                          return (
                            <div
                              key={cat.id}
                              className={`d-flex align-items-center justify-content-between px-2.5 py-1.5 rounded-2 fs-8 cursor-pointer transition-all ${
                                isSelected ? 'text-white fw-bold' : 'text-light'
                              }`}
                              style={{
                                cursor: 'pointer',
                                background: isSelected ? 'rgba(16, 185, 129, 0.22)' : 'transparent'
                              }}
                              onClick={() => {
                                setSelectedCategoryId(cat.id);
                                setIsCatDropdownOpen(false);
                                setCatSearch('');
                                setAutoDetectedCat(null);
                                haptics.light();
                              }}
                            >
                              <div className="d-flex align-items-center gap-2">
                                <span>{cat.icon}</span>
                                <span>{cat.name}</span>
                              </div>
                              {isSelected && <Check size={14} className="text-emerald" />}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {/* Quick Frequent Category Chips */}
                {!isCatDropdownOpen && (
                  <div className="d-flex gap-1 overflow-x-auto no-scrollbar mt-1.5 pt-0.5">
                    {activeCategories.slice(0, 5).map(cat => (
                      <button
                        key={cat.id}
                        type="button"
                        className={`ios-chip py-0.5 px-2 fs-8 text-nowrap ${selectedCategoryId === cat.id ? 'active' : ''}`}
                        onClick={() => {
                          setSelectedCategoryId(cat.id);
                          setAutoDetectedCat(null);
                          haptics.light();
                        }}
                      >
                        <span>{cat.icon}</span> <span>{cat.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Consolidated Account & Payment Mode Section */}
              <div className="glass-card p-2 mb-2">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <span className="text-dim fs-8 fw-bold text-uppercase">Payment Source</span>
                  {selectedAccount && !isCreditCard && (
                    <span className="fs-8 text-dim">
                      Bal: <strong className="text-light mono-font">{formatINR(selectedAccount.currentBalance)}</strong>
                    </span>
                  )}
                </div>

                {/* Account Quick Pills */}
                <div className="d-flex gap-1 overflow-x-auto no-scrollbar pb-0.5 mb-1">
                  {bankAccounts.map(acc => {
                    const isSelected = selectedBankId === acc.id && !isCreditCard;
                    const isCash = acc.accountType?.toLowerCase().includes('cash') || acc.bankName.toLowerCase().includes('cash');

                    return (
                      <button
                        key={acc.id}
                        type="button"
                        className={`btn btn-sm rounded-3 py-1 px-2 fs-8 d-flex align-items-center gap-1 text-nowrap transition-all ${
                          isSelected
                            ? 'btn-success fw-bold text-white shadow-sm'
                            : 'btn-outline-secondary text-light border-opacity-25'
                        }`}
                        style={isSelected ? { background: 'linear-gradient(135deg, #30d158 0%, #249d42 100%)', border: 'none' } : {}}
                        onClick={() => { handleAccountSelect(acc); haptics.light(); }}
                      >
                        {isCash ? <Wallet size={11} /> : <Building2 size={11} />}
                        <span>{acc.bankName}</span>
                      </button>
                    );
                  })}

                  {/* Credit Card Option */}
                  {paymentMethods.some(p => p.name === 'Credit Card') && (
                    <button
                      type="button"
                      className={`btn btn-sm rounded-3 py-1 px-2 fs-8 d-flex align-items-center gap-1 text-nowrap transition-all ${
                        isCreditCard
                          ? 'btn-warning fw-bold text-dark shadow-sm'
                          : 'btn-outline-secondary text-light border-opacity-25'
                      }`}
                      onClick={() => {
                        const cc = paymentMethods.find(p => p.name === 'Credit Card');
                        if (cc) setSelectedPaymentMethodId(cc.id);
                        haptics.light();
                      }}
                    >
                      <CreditCard size={11} />
                      <span>Credit Card</span>
                    </button>
                  )}
                </div>

                {/* Inline Balance Deduction Indicator */}
                {selectedAccount && !isCreditCard && numAmount > 0 && (
                  <div className="fs-8 d-flex justify-content-between align-items-center px-1" style={{ fontSize: '11px' }}>
                    <span className="text-dim">
                      From <strong className="text-white">{selectedAccount.bankName}</strong>:
                    </span>
                    <div className="d-flex align-items-center gap-1 mono-font">
                      <span className="text-danger">-{formatINR(numAmount)}</span>
                      <span className="text-dim">→</span>
                      <span className={`fw-bold ${remainingBalance < 0 ? 'text-danger' : 'text-emerald'}`}>
                        {formatINR(remainingBalance)}
                      </span>
                    </div>
                  </div>
                )}
                {isCreditCard && (
                  <span className="text-warning fs-8 px-1 d-block" style={{ fontSize: '11px' }}>
                    Added to credit card dues.
                  </span>
                )}
                {hasInsufficientFunds && (
                  <span className="text-danger fs-8 px-1 d-block fw-semibold" style={{ fontSize: '11px' }}>
                    ⚠️ Warning: Exceeds balance ({formatINR(currentAccBalance)}).
                  </span>
                )}
              </div>
            </div>

            {/* Sticky Bottom Action Footer */}
            <div
              className="pt-1 border-top border-white border-opacity-10 mt-auto flex-shrink-0"
              style={{
                paddingBottom: 'max(6px, env(safe-area-inset-bottom, 6px))'
              }}
            >
              <button
                type="submit"
                className="btn btn-success btn-lg w-100 py-2 fw-bold rounded-4 d-flex align-items-center justify-content-center gap-2 shadow-lg"
                style={{
                  background: isEditMode
                    ? 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)'
                    : 'linear-gradient(135deg, #30d158 0%, #249d42 100%)',
                  border: 'none',
                  boxShadow: isEditMode
                    ? '0 4px 16px rgba(14, 165, 233, 0.4)'
                    : '0 4px 16px rgba(48, 209, 88, 0.4)',
                  fontSize: '13px'
                }}
                disabled={isSubmitting || numAmount <= 0}
              >
                <Check size={16} />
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
        )}
      </div>
    </div>
  );
};
