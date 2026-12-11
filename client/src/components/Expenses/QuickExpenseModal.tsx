import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Expense,
  ExpenseCategory,
  PaymentMethod,
  BankAccount,
  CreateExpenseDTO,
  ErpStageSnapshot,
  formatINR,
  formatDateIndian,
  isDebtRepaymentExpense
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
  ChevronUp,
  Mic,
  MicOff,
  ListPlus,
  Sparkles,
  Camera,
  Smartphone,
  ClipboardPaste,
  Users,
  Repeat,
  Trash2
} from 'lucide-react';
import { api } from '../../services/api';
import confetti from 'canvas-confetti';
import { haptics } from '../../utils/haptics';
import { useSheetDismiss } from '../../hooks/useSheetDismiss';
import {
  predictCategory,
  parseBulkExpenseText,
  parseBankSmsNotification,
  ParsedBulkExpense,
  ParsedSmsExpense
} from '../../services/smartCategorizer';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  categories: ExpenseCategory[];
  paymentMethods: PaymentMethod[];
  bankAccounts?: BankAccount[];
  onSubmit: (dto: CreateExpenseDTO) => Promise<boolean>;
  onUpdate?: (id: number, dto: CreateExpenseDTO) => Promise<boolean>;
  onDelete?: (id: number) => void;
  expenseToEdit?: Expense | null;
  dailyTarget?: number;
  spentToday?: number;
  erpForecast?: ErpStageSnapshot;
  onOpenCategoryManager: () => void;
  onOpenSplitBill?: (amount?: number) => void;
  onOpenSubscriptions?: () => void;
}

export const QuickExpenseModal: React.FC<Props> = ({
  isOpen,
  onClose,
  categories,
  paymentMethods,
  bankAccounts = [],
  onSubmit,
  onUpdate,
  onDelete,
  expenseToEdit,
  dailyTarget = 0,
  spentToday = 0,
  erpForecast,
  onOpenCategoryManager,
  onOpenSplitBill,
  onOpenSubscriptions
}) => {
  const isEditMode = Boolean(expenseToEdit);

  const [amount, setAmount] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<number>(1);
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState<number>(1);
  const [selectedBankId, setSelectedBankId] = useState<number | undefined>(undefined);
  const [description, setDescription] = useState('');
  const [expenseDate, setExpenseDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRecurringSubscription, setIsRecurringSubscription] = useState(false);

  // Mode: 'single' | 'bulk'
  const [modalMode, setModalMode] = useState<'single' | 'bulk' | 'sms'>('single');
  const [smsText, setSmsText] = useState('');
  const [parsedSms, setParsedSms] = useState<ParsedSmsExpense | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [receiptFileName, setReceiptFileName] = useState<string>('');
  const [receiptFileSize, setReceiptFileSize] = useState<number>(0);
  const [receiptFileType, setReceiptFileType] = useState<string>('image/jpeg');
  const receiptFileInputRef = useRef<HTMLInputElement>(null);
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
  const descInputRef = useRef<HTMLInputElement>(null);
  const [focusedField, setFocusedField] = useState<'amount' | 'desc' | null>(null);
  const { dragY, isDragging, handleTouchProps } = useSheetDismiss(isOpen, onClose);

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

  // Parse Bank SMS / UPI notification in real-time
  useEffect(() => {
    if (smsText.trim()) {
      const parsed = parseBankSmsNotification(smsText, activeCategories, bankAccounts, selectedCategoryId);
      setParsedSms(parsed);
    } else {
      setParsedSms(null);
    }
  }, [smsText, activeCategories, bankAccounts, selectedCategoryId]);

  const handleReceiptChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReceiptFileName(file.name);
    setReceiptFileSize(file.size);
    setReceiptFileType(file.type || 'image/jpeg');
    const reader = new FileReader();
    reader.onload = () => {
      setReceiptPreview(reader.result as string);
      haptics.light();
    };
    reader.readAsDataURL(file);
  };

  const removeReceipt = () => {
    setReceiptPreview(null);
    setReceiptFileName('');
    setReceiptFileSize(0);
    if (receiptFileInputRef.current) receiptFileInputRef.current.value = '';
    haptics.light();
  };

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (catDropdownRef.current && !catDropdownRef.current.contains(e.target as Node)) {
        setIsCatDropdownOpen(false);
      }
    };
    if (isCatDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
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

  // Quick presets & user-remembered recent chips
  const [frequentChips, setFrequentChips] = useState<Array<{ label: string; amount: number; cat?: string; catId?: number; desc: string }>>([
    { label: '☕ Chai ₹40', amount: 40, cat: 'Tea/Coffee', desc: 'Chai & snacks' },
    { label: '⛽ Petrol ₹300', amount: 300, cat: 'Petrol', desc: 'Bike petrol' },
    { label: '🍔 Lunch ₹150', amount: 150, cat: 'Food', desc: 'Lunch meal' },
    { label: '🛒 Grocery ₹500', amount: 500, cat: 'Home Expenses', desc: 'Grocery essentials' },
    { label: '🥛 Milk ₹60', amount: 60, cat: 'Home Expenses', desc: 'Milk & dairy' }
  ]);

  // Load stored chips on open
  useEffect(() => {
    try {
      const raw = localStorage.getItem('fintracker_recent_chips');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Merge recent chips with default essentials
          setFrequentChips(parsed);
        }
      }
    } catch {}
  }, [isOpen]);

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

        // Auto-select last used bank & payment method from memory, or primary salary
        try {
          const savedBankId = localStorage.getItem('fintracker_last_bank_id');
          const savedPmId = localStorage.getItem('fintracker_last_pm_id');

          const bankToSelect = savedBankId && bankAccounts.some(b => b.id === Number(savedBankId))
            ? Number(savedBankId)
            : (bankAccounts.find(b => b.isPrimarySalary) || bankAccounts[0])?.id;

          const pmToSelect = savedPmId && paymentMethods.some(p => p.id === Number(savedPmId))
            ? Number(savedPmId)
            : (paymentMethods.find(p => p.name?.toLowerCase() === 'upi') || paymentMethods[0])?.id;

          if (bankToSelect) setSelectedBankId(bankToSelect);
          if (pmToSelect) setSelectedPaymentMethodId(pmToSelect);
        } catch {
          const primaryAcc = bankAccounts.find(b => b.isPrimarySalary) || bankAccounts[0];
          if (primaryAcc) setSelectedBankId(primaryAcc.id);
          const upiPm = paymentMethods.find(p => p.name?.toLowerCase() === 'upi') || paymentMethods[0];
          if (upiPm) setSelectedPaymentMethodId(upiPm.id);
        }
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

  const handlePreset = (preset: { amount: number; cat?: string; catId?: number; desc: string }) => {
    setAmount(preset.amount.toString());
    if (preset.catId && activeCategories.some(c => c.id === preset.catId)) {
      setSelectedCategoryId(preset.catId);
    } else if (preset.cat) {
      const matchedCat = activeCategories.find(c => c.name.toLowerCase().includes((preset.cat || '').toLowerCase()));
      if (matchedCat) setSelectedCategoryId(matchedCat.id);
    }
    setDescription(preset.desc || '');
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
  const isDebtRepaymentCat = selectedCategory ? isDebtRepaymentExpense(selectedCategory) : false;
  const selectedPaymentMethod = paymentMethods.find(p => p.id === selectedPaymentMethodId);
  const pmName = selectedPaymentMethod?.name || 'UPI';
  const isCreditCard = pmName.toLowerCase().includes('credit');
  const isCash = pmName.toLowerCase() === 'cash';

  const selectedAccount = bankAccounts.find(b => b.id === selectedBankId);
  const currentAccBalance = selectedAccount ? Number(selectedAccount.currentBalance) : 0;
  const remainingBalance = Math.round((currentAccBalance - numAmount) * 100) / 100;
  const hasInsufficientFunds = !isCreditCard && numAmount > 0 && remainingBalance < 0;

  const matchedCatMrp = !isDebtRepaymentCat && selectedCategory && erpForecast
    ? erpForecast.categoryForecasts.find(
        c => c.categoryName.toLowerCase() === selectedCategory.name.toLowerCase()
      )
    : undefined;
  const projectedCatStageSpend = matchedCatMrp
    ? matchedCatMrp.currentStageSpend + (isEditMode ? 0 : numAmount)
    : 0;
  const catPaceExceeded = Boolean(
    matchedCatMrp &&
      numAmount > 0 &&
      (projectedCatStageSpend > matchedCatMrp.budgetTarget ||
        (matchedCatMrp.lastCycleStageSpend > 0 &&
          projectedCatStageSpend > matchedCatMrp.lastCycleStageSpend * 1.15))
  );
  const catPaceWatch = Boolean(
    matchedCatMrp &&
      !catPaceExceeded &&
      numAmount > 0 &&
      projectedCatStageSpend > matchedCatMrp.budgetTarget * 0.85
  );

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
      if (receiptPreview) {
        try {
          await api.createDocument({
            title: `Bill Receipt: ₹${numAmount} - ${description.trim() || selectedCategory.name}`,
            originalFileName: receiptFileName || 'receipt.jpg',
            fileType: receiptFileType || 'image/jpeg',
            fileSize: receiptFileSize || 50000,
            fileData: receiptPreview,
            folderName: 'Receipts',
            category: 'Shopping',
            notes: `Auto-attached receipt from expense of ₹${numAmount} logged on ${expenseDate}`
          });
        } catch (docErr) {
          console.warn('Notice uploading receipt to vault:', docErr);
        }
      }

      if (isRecurringSubscription && numAmount > 0) {
        try {
          const savedSubs = localStorage.getItem('finTracker_subscriptions_v1');
          const subs = savedSubs ? JSON.parse(savedSubs) : [];
          const renewalDay = new Date(expenseDate).getDate() || 1;
          const newSub = {
            id: Date.now().toString(),
            name: description.trim() || selectedCategory.name,
            amount: numAmount,
            renewalDay,
            category: selectedCategory.name,
            icon: selectedCategory.icon || '🔁',
            bankAccountId: selectedBankId,
            lastPaidMonthYear: expenseDate.slice(0, 7)
          };
          subs.push(newSub);
          localStorage.setItem('finTracker_subscriptions_v1', JSON.stringify(subs));
        } catch (e) {
          console.warn('Could not save recurring subscription', e);
        }
      }

      if (!isEditMode && (isDebtRepaymentCat || (dailyTarget > 0 && spentToday + numAmount <= dailyTarget))) {
        try {
          confetti({
            particleCount: 35,
            spread: 70,
            origin: { y: 0.6 }
          });
        } catch (err) {}
      }

      // Remember last used bank & payment method for faster 1-tap logging next time
      if (selectedBankId) {
        try { localStorage.setItem('fintracker_last_bank_id', String(selectedBankId)); } catch {}
      }
      if (selectedPaymentMethodId) {
        try { localStorage.setItem('fintracker_last_pm_id', String(selectedPaymentMethodId)); } catch {}
      }

      // Save to recent frequent chips
      try {
        const chipLabel = description.trim()
          ? `${description.trim().substring(0, 12)} ₹${numAmount}`
          : `${selectedCategory.name} ₹${numAmount}`;
        const newChip = {
          label: chipLabel,
          amount: numAmount,
          cat: selectedCategory.name,
          catId: selectedCategoryId,
          desc: description.trim() || selectedCategory.name
        };
        const rawSaved = localStorage.getItem('fintracker_recent_chips');
        const existing: any[] = rawSaved ? JSON.parse(rawSaved) : [];
        const filtered = [newChip, ...existing.filter(c => c.label !== newChip.label)].slice(0, 5);
        localStorage.setItem('fintracker_recent_chips', JSON.stringify(filtered));
        setFrequentChips(filtered);
      } catch {}

      setAmount('');
      setDescription('');
      setReceiptPreview(null);
      setReceiptFileName('');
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

    const handleSmsSubmit = async () => {
    if (!parsedSms || parsedSms.amount <= 0) return;
    setIsSubmitting(true);
    haptics.medium();
    const success = await onSubmit({
      amount: parsedSms.amount,
      categoryId: parsedSms.categoryId,
      paymentMethodId: selectedPaymentMethodId,
      bankAccountId: parsedSms.bankAccountId || selectedBankId,
      expenseDate: parsedSms.date || expenseDate,
      description: parsedSms.description
    });
    setIsSubmitting(false);
    if (success) {
      haptics.success();
      try {
        confetti({ particleCount: 35, spread: 70, origin: { y: 0.6 } });
      } catch (err) {}
      setSmsText('');
      setParsedSms(null);
      onClose();
    }
  };

  const handleSmsTransferToSingle = () => {
    if (!parsedSms) return;
    setAmount(parsedSms.amount.toString());
    setDescription(parsedSms.description);
    setSelectedCategoryId(parsedSms.categoryId);
    if (parsedSms.bankAccountId) setSelectedBankId(parsedSms.bankAccountId);
    if (parsedSms.date) setExpenseDate(parsedSms.date);
    setModalMode('single');
    haptics.light();
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className="ios-modal-backdrop" style={{ zIndex: 9999 }} onClick={onClose}>
      <div
        className="ios-modal-sheet d-flex flex-column"
        onClick={e => e.stopPropagation()}
        style={{
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
          transition: isDragging ? 'none' : undefined
        }}
      >
        {/* Drag Handle + Header (Swipe down to close) */}
        <div {...handleTouchProps} className="flex-shrink-0">
          <div className="ios-grab-handle" />

          {/* Modal Header */}
          <div className="d-flex justify-content-between align-items-center mb-2">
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
            className="d-flex align-items-center justify-content-center rounded-full border-0 cursor-pointer text-dim"
            style={{ width: '44px', height: '44px', backgroundColor: 'var(--ios-surface-subtle, #1E293B)' }}
            onClick={onClose}
            aria-label="Close"
          >
            <X size={20} />
          </button>
          </div>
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
              <ListPlus size={13} className="me-1 text-info" /> Bulk
            </button>
            <button
              type="button"
              className={`btn btn-sm flex-fill rounded-2 fw-bold fs-8 py-1 ${
                modalMode === 'sms' ? 'btn-light text-dark shadow-sm' : 'text-dim'
              }`}
              onClick={() => {
                setModalMode('sms');
                haptics.light();
              }}
            >
              <Smartphone size={13} className="me-1 text-warning" /> 📲 Bank SMS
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
                    className="form-control form-control-sm form-control-custom mono-font fs-8 py-0.5 border-0 bg-transparent"
                    style={{ minWidth: '125px', outline: 'none', boxShadow: 'none', color: 'var(--ios-text-primary, #F8FAFC)' }}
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
        ) : modalMode === 'sms' && !isEditMode ? (
          /* SMS / UPI PARSER MODE */
          <div className="d-flex flex-column flex-grow-1 overflow-hidden" style={{ minHeight: 0 }}>
            <div className="overflow-y-auto pe-1 flex-grow-1 no-scrollbar" style={{ minHeight: 0 }}>
              {/* Text Input Card */}
              <div className="glass-card p-2.5 mb-2">
                <div className="d-flex justify-content-between align-items-center mb-1.5">
                  <span className="text-dim fs-8 fw-bold text-uppercase d-flex align-items-center gap-1">
                    <Smartphone size={13} className="text-warning" /> Paste Bank SMS / UPI Alert
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-warning py-0.5 px-2 rounded-pill fs-8 fw-semibold d-flex align-items-center gap-1"
                    onClick={async () => {
                      try {
                        const clip = await navigator.clipboard.readText();
                        if (clip) {
                          setSmsText(clip);
                          haptics.light();
                        }
                      } catch {
                        // ignore if clipboard permission denied
                      }
                    }}
                    title="Paste from Device Clipboard"
                  >
                    <ClipboardPaste size={12} /> Paste
                  </button>
                </div>

                <textarea
                  className="ios-input fs-8 p-2.5 rounded-3 w-100 mono-font text-white"
                  rows={4}
                  placeholder={`Paste any Bank SMS or UPI alert:\n"Alert: Rs 250.00 spent on HDFC Bank Card ending 1234 on 23-Nov-26 at SWIGGY"\nor\n"Paid ₹70 to Coconut Shop via PhonePe from Canara Bank"`}
                  value={smsText}
                  onChange={e => setSmsText(e.target.value)}
                  style={{ resize: 'none', background: 'rgba(0,0,0,0.35)', border: '1px solid rgba(255,255,255,0.1)' }}
                  autoFocus
                />

                {/* Quick Sample Presets */}
                <div className="d-flex align-items-center gap-1.5 mt-2 overflow-x-auto no-scrollbar">
                  <span className="text-dim fs-9 flex-shrink-0">Try Sample:</span>
                  <button
                    type="button"
                    className="ios-chip py-0.5 px-2 fs-9 flex-shrink-0"
                    onClick={() => {
                      setSmsText('Alert: Rs 180.00 debited from Canara Bank A/c ending 5678 on 23-Nov-2026 to SWIGGY. UPI Ref: 33445566.');
                      haptics.light();
                    }}
                  >
                    🍜 Swiggy ₹180
                  </button>
                  <button
                    type="button"
                    className="ios-chip py-0.5 px-2 fs-9 flex-shrink-0"
                    onClick={() => {
                      setSmsText('Paid Rs 70.00 to Coconut Vendor via PhonePe from HDFC Bank A/c 1234 on 23-Nov-2026');
                      haptics.light();
                    }}
                  >
                    🥥 Coconut ₹70
                  </button>
                  <button
                    type="button"
                    className="ios-chip py-0.5 px-2 fs-9 flex-shrink-0"
                    onClick={() => {
                      setSmsText('INR 300.00 spent on Indian Oil Petrol with SBI Card ending 9988');
                      haptics.light();
                    }}
                  >
                    ⛽ Petrol ₹300
                  </button>
                </div>
              </div>

              {/* Parsed Result Card */}
              {parsedSms ? (
                <div
                  className="glass-card p-3 mb-2 animate-fadeIn"
                  style={{
                    background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, rgba(15, 23, 42, 0.7) 100%)',
                    border: '1px solid rgba(16, 185, 129, 0.4)'
                  }}
                >
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className="badge-soft badge-soft-success fs-8 fw-bold d-flex align-items-center gap-1">
                      <Check size={12} /> SMS Successfully Parsed
                    </span>
                    <span className="mono-font fw-bold fs-4 text-emerald">
                      {formatINR(parsedSms.amount)}
                    </span>
                  </div>

                  <div className="d-flex flex-column gap-1.5 fs-8">
                    <div className="d-flex justify-content-between align-items-center">
                      <span className="text-dim">Description / Payee:</span>
                      <strong className="text-white text-truncate" style={{ maxWidth: '60%' }}>
                        {parsedSms.description}
                      </strong>
                    </div>
                    <div className="d-flex justify-content-between align-items-center">
                      <span className="text-dim">Detected Category:</span>
                      <span className="badge-soft badge-soft-primary fs-8">
                        {parsedSms.categoryIcon} {parsedSms.categoryName}
                      </span>
                    </div>
                    <div className="d-flex justify-content-between align-items-center">
                      <span className="text-dim">Bank Account:</span>
                      <strong className="text-info">{parsedSms.bankName || 'Primary Account'}</strong>
                    </div>
                    <div className="d-flex justify-content-between align-items-center">
                      <span className="text-dim">Expense Date:</span>
                      <span className="mono-font text-light">{formatDateIndian(parsedSms.date)}</span>
                    </div>
                  </div>

                  <div className="d-flex gap-2 mt-3 pt-2 border-top border-white border-opacity-10">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-light rounded-3 py-1.5 px-2 flex-fill fs-8 fw-semibold d-flex align-items-center justify-content-center gap-1"
                      onClick={handleSmsTransferToSingle}
                    >
                      <Pencil size={12} />
                      <span>Edit in Form</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-success rounded-3 py-1.5 px-3 flex-fill fs-8 fw-bold d-flex align-items-center justify-content-center gap-1 shadow-sm"
                      onClick={handleSmsSubmit}
                      disabled={isSubmitting}
                      style={{ background: 'linear-gradient(135deg, #30d158 0%, #249d42 100%)', border: 'none' }}
                    >
                      <Check size={14} />
                      <span>{isSubmitting ? 'Logging...' : `Log Expense (${formatINR(parsedSms.amount)})`}</span>
                    </button>
                  </div>
                </div>
              ) : smsText.trim() ? (
                <div className="p-3 rounded-3 bg-danger bg-opacity-10 border border-danger border-opacity-20 text-danger fs-8 text-center mb-2">
                  <AlertTriangle size={16} className="mb-1 d-block mx-auto text-danger" />
                  Could not identify expense amount from this text. Ensure it contains "Rs. XXX", "₹XXX" or "INR XXX".
                </div>
              ) : (
                <div className="p-3 rounded-3 text-center text-dim fs-8 border border-white border-opacity-10" style={{ background: 'rgba(255,255,255,0.02)' }}>
                  <Sparkles size={16} className="text-warning mb-1 d-block mx-auto" />
                  Copy an SMS or UPI payment notification from your bank and paste it above or tap "Paste". Amount, vendor, category & bank account will be automatically recognized!
                </div>
              )}
            </div>
          </div>
        ) : (
          /* SINGLE EXPENSE FORM */
          <form onSubmit={handleSubmit} className="d-flex flex-column flex-grow-1 overflow-hidden" style={{ minHeight: 0 }}>
            <div className="overflow-y-auto pe-1 flex-grow-1 no-scrollbar" style={{ minHeight: 0 }}>
              {/* 1. Date Bar at Top (Mobile First - Crisp iOS Date Display) */}
              <div className="glass-card p-2 mb-2 d-flex align-items-center justify-content-between gap-2">
                <div className="position-relative d-flex align-items-center gap-2 flex-grow-1 px-1 py-1 rounded-2" style={{ minWidth: 0 }}>
                  <Calendar size={15} className="text-emerald flex-shrink-0" />
                  <span className="mono-font fs-8 fw-semibold text-truncate" style={{ color: 'var(--ios-text-primary, #F8FAFC)' }}>
                    {formatDateIndian(expenseDate)}
                  </span>
                  <input
                    type="date"
                    value={expenseDate}
                    onChange={e => setExpenseDate(e.target.value)}
                    max={new Date().toISOString().split('T')[0]}
                    aria-label="Expense Date"
                    required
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

              {/* Quick Presets & Frequent Expense Chips (Add mode) */}
              {!isEditMode && (
                <div className="d-flex align-items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 mb-2">
                  <span className="text-dim fs-9 flex-shrink-0 fw-semibold">Quick Tap:</span>
                  {frequentChips.map((p, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="ios-chip text-nowrap flex-shrink-0 py-0.5 px-2.5 fs-8 fw-semibold"
                      style={{
                        background: 'rgba(255, 255, 255, 0.05)',
                        border: '1px solid rgba(255, 255, 255, 0.1)',
                        color: '#f8fafc'
                      }}
                      onClick={() => { handlePreset(p); haptics.light(); }}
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
                  <div className="d-flex align-items-center gap-2">
                    {amount && (
                      <button
                        type="button"
                        className="btn btn-sm btn-link text-dim p-0 text-decoration-none fs-8 fw-semibold"
                        onClick={() => { setAmount(''); haptics.light(); }}
                      >
                        Clear
                      </button>
                    )}
                    {focusedField === 'amount' && (
                      <button
                        type="button"
                        className="px-2 py-0.5 rounded-pill border-0 fs-9 fw-bold text-white"
                        style={{ backgroundColor: '#10B981' }}
                        onMouseDown={e => e.preventDefault()}
                        onClick={() => {
                          descInputRef.current?.focus();
                          haptics.light();
                        }}
                      >
                        Next →
                      </button>
                    )}
                  </div>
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
                    enterKeyHint="next"
                    pattern="[0-9]*\.?[0-9]*"
                    autoComplete="off"
                    className="mono-font fw-bold bg-transparent border-0 p-0 text-start"
                    style={{
                      fontSize: '2rem',
                      outline: 'none',
                      boxShadow: 'none',
                      letterSpacing: '-0.02em',
                      width: amount ? `${Math.max(2, amount.length + 0.3)}ch` : '3ch',
                      maxWidth: '200px',
                      lineHeight: 1,
                      caretColor: '#30d158',
                      color: 'var(--ios-text-primary, #F8FAFC)'
                    }}
                    placeholder="0"
                    value={amount}
                    onFocus={() => setFocusedField('amount')}
                    onBlur={() => setFocusedField(prev => (prev === 'amount' ? null : prev))}
                    onChange={e => {
                      const val = e.target.value;
                      if (val === '' || /^\d*\.?\d*$/.test(val)) {
                        setAmount(val);
                      }
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        descInputRef.current?.focus();
                      }
                    }}
                    required
                  />
                </div>

                {/* Quick Increment Pills */}
                <div className="d-flex justify-content-center align-items-center gap-1.5 mt-1 flex-wrap">
                  <button type="button" className="ios-chip py-0.5 px-2 fs-8" onClick={() => { addAmount(50); haptics.light(); }}>
                    +₹50
                  </button>
                  <button type="button" className="ios-chip py-0.5 px-2 fs-8" onClick={() => { addAmount(100); haptics.light(); }}>
                    +₹100
                  </button>
                  <button type="button" className="ios-chip py-0.5 px-2 fs-8" onClick={() => { addAmount(500); haptics.light(); }}>
                    +₹500
                  </button>
                  <button type="button" className="ios-chip py-0.5 px-2 fs-8" onClick={() => { addAmount(1000); haptics.light(); }}>
                    +₹1,000
                  </button>
                  {numAmount > 0 && onOpenSplitBill && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-info py-0.5 px-2 rounded-pill fs-8 fw-semibold d-inline-flex align-items-center gap-1 animate-fadeIn shadow-sm"
                      onClick={() => {
                        onClose();
                        onOpenSplitBill(numAmount);
                        haptics.light();
                      }}
                      title="Split this bill with friends / roommates"
                    >
                      <Users size={11} /> Split Bill
                    </button>
                  )}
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
                    ref={descInputRef}
                    type="text"
                    enterKeyHint="done"
                    className="form-control form-control-sm form-control-custom fs-8 py-1.5 flex-grow-1"
                    style={{ fontSize: '16px', minHeight: '42px' }}
                    placeholder="Description (e.g. Swiggy, tea, petrol, curd)"
                    value={description}
                    onFocus={() => setFocusedField('desc')}
                    onBlur={() => setFocusedField(prev => (prev === 'desc' ? null : prev))}
                    onChange={e => handleDescriptionChange(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        descInputRef.current?.blur();
                      }
                    }}
                  />
                  {focusedField === 'desc' && (
                    <button
                      type="button"
                      className="btn btn-sm rounded-3 py-1 px-2.5 fw-bold text-white border-0 flex-shrink-0"
                      style={{ minHeight: '38px', backgroundColor: '#10B981', fontSize: '12px' }}
                      onMouseDown={e => e.preventDefault()}
                      onClick={() => {
                        descInputRef.current?.blur();
                        haptics.light();
                      }}
                    >
                      Done ✓
                    </button>
                  )}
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

              {/* Searchable Category Dropdown Only */}
              <div className="glass-card p-2 mb-2" ref={catDropdownRef}>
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
                    <Settings2 size={12} /> Manage
                  </button>
                </div>

                {!isCatDropdownOpen ? (
                  /* Collapsed Searchable Dropdown Trigger */
                  <div
                    className="d-flex align-items-center justify-content-between p-2 rounded-3 bg-white bg-opacity-5 border border-white border-opacity-10 cursor-pointer"
                    style={{ cursor: 'pointer', minHeight: '38px' }}
                    onClick={() => {
                      setIsCatDropdownOpen(true);
                      haptics.light();
                    }}
                  >
                    <div className="d-flex align-items-center gap-2 text-truncate">
                      <span className="fs-6">{selectedCategory?.icon || '📁'}</span>
                      <span className="text-white fw-semibold fs-7 text-truncate">
                        {selectedCategory?.name || 'Select Category'}
                      </span>
                    </div>
                    <div className="d-flex align-items-center gap-1.5 text-dim fs-8 flex-shrink-0">
                      <Search size={13} className="text-emerald" />
                      <ChevronDown size={14} />
                    </div>
                  </div>
                ) : (
                  /* Expanded Searchable Dropdown (Inline in document flow - never overlaps or hides behind below fields!) */
                  <div
                    className="d-flex flex-column gap-2 p-2 rounded-3 animate-fadeIn"
                    style={{
                      backgroundColor: 'var(--ios-surface-subtle, #1E293B)',
                      border: '1px solid var(--ios-border-hairline, #1F2937)'
                    }}
                  >
                    {/* Live Search Input Bar */}
                    <div
                      className="d-flex align-items-center gap-2 px-2.5 py-1.5 rounded-2"
                      style={{
                        backgroundColor: 'var(--ios-surface-card, #111827)',
                        border: '1px solid var(--ios-border-hairline, #1F2937)'
                      }}
                    >
                      <Search size={14} className="text-emerald flex-shrink-0" />
                      <input
                        ref={catSearchInputRef}
                        type="search"
                        inputMode="search"
                        enterKeyHint="search"
                        className="border-0 bg-transparent fs-8 w-100"
                        style={{ outline: 'none', boxShadow: 'none', fontSize: '16px', color: 'var(--ios-text-primary, #F8FAFC)' }}
                        placeholder="Type to filter categories (e.g. food, tea, fuel)..."
                        value={catSearch}
                        onChange={e => setCatSearch(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            if (filteredCategories.length > 0) {
                              setSelectedCategoryId(filteredCategories[0].id);
                              setIsCatDropdownOpen(false);
                              setCatSearch('');
                              setAutoDetectedCat(null);
                            }
                            catSearchInputRef.current?.blur();
                          }
                        }}
                        autoFocus
                      />
                      {catSearch && (
                        <button
                          type="button"
                          className="btn btn-sm btn-link text-dim p-0"
                          onClick={() => setCatSearch('')}
                          title="Clear search"
                        >
                          <X size={13} />
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-sm btn-link text-dim p-0 ms-1"
                        onClick={() => {
                          setIsCatDropdownOpen(false);
                          setCatSearch('');
                          haptics.light();
                        }}
                        title="Close dropdown"
                      >
                        <ChevronUp size={15} />
                      </button>
                    </div>

                    {/* Filtered Category Scrollable List */}
                    <div className="d-flex flex-column gap-1 overflow-y-auto no-scrollbar" style={{ maxHeight: '160px' }}>
                      {filteredCategories.length === 0 ? (
                        <div className="text-dim fs-8 p-3 text-center">
                          No categories matching "{catSearch}"
                        </div>
                      ) : (
                        filteredCategories.map(cat => {
                          const isSelected = selectedCategoryId === cat.id;
                          return (
                            <div
                              key={cat.id}
                              className={`d-flex align-items-center justify-content-between px-2.5 py-2 rounded-2 fs-8 cursor-pointer transition-all ${
                                isSelected ? 'text-white fw-bold' : 'text-light'
                              }`}
                              style={{
                                cursor: 'pointer',
                                background: isSelected ? 'rgba(16, 185, 129, 0.22)' : 'rgba(255, 255, 255, 0.03)'
                              }}
                              onClick={() => {
                                setSelectedCategoryId(cat.id);
                                setIsCatDropdownOpen(false);
                                setCatSearch('');
                                setAutoDetectedCat(null);
                                haptics.light();
                              }}
                            >
                              <div className="d-flex align-items-center gap-2 min-w-0">
                                <span className="fs-6">{cat.icon}</span>
                                <span className="text-truncate">{cat.name}</span>
                                {isDebtRepaymentExpense(cat) && (
                                  <span
                                    className="px-1.5 py-0 rounded-pill fw-bold flex-shrink-0"
                                    style={{
                                      fontSize: '9px',
                                      backgroundColor: 'rgba(139, 92, 246, 0.25)',
                                      color: '#C4B5FD',
                                      border: '1px solid rgba(139, 92, 246, 0.35)'
                                    }}
                                  >
                                    Debt
                                  </span>
                                )}
                              </div>
                              {isSelected && <Check size={14} className="text-emerald flex-shrink-0" />}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {isDebtRepaymentCat ? (
                  <div
                    className="mt-2 px-2.5 py-1.5 rounded-3 d-flex align-items-center gap-2"
                    style={{
                      backgroundColor: 'rgba(139, 92, 246, 0.14)',
                      border: '1px solid rgba(139, 92, 246, 0.35)',
                      fontSize: '11px',
                      color: '#DDD6FE'
                    }}
                  >
                    <span>🏦</span>
                    <span>
                      <strong>Loan / Debt Repayment:</strong> Debits bank account &amp; tracks in Debt graphs. Excluded from Daily Spend Split.
                    </span>
                  </div>
                ) : matchedCatMrp && (
                  <div
                    className="mt-2 px-2.5 py-1.5 rounded-3 d-flex align-items-center justify-content-between gap-2 flex-wrap"
                    style={{
                      backgroundColor: catPaceExceeded
                        ? 'rgba(239, 68, 68, 0.15)'
                        : catPaceWatch
                        ? 'rgba(245, 158, 11, 0.14)'
                        : 'rgba(16, 185, 129, 0.12)',
                      border: catPaceExceeded
                        ? '1px solid rgba(239, 68, 68, 0.4)'
                        : catPaceWatch
                        ? '1px solid rgba(245, 158, 11, 0.35)'
                        : '1px solid rgba(16, 185, 129, 0.3)',
                      fontSize: '11px',
                      color: catPaceExceeded ? '#FCA5A5' : catPaceWatch ? '#FCD34D' : '#6EE7B7'
                    }}
                  >
                    <span className="d-flex align-items-center gap-1.5">
                      {catPaceExceeded && <AlertTriangle size={13} className="flex-shrink-0" />}
                      <span>
                        <strong>
                          {catPaceExceeded
                            ? 'Over Stage Pace'
                            : catPaceWatch
                            ? 'Near MRP Limit'
                            : 'MRP On Track'}
                        </strong>
                        {' · '}
                        Stage total: {formatINR(projectedCatStageSpend)}
                        {matchedCatMrp.lastCycleStageSpend > 0
                          ? ` (Last: ${formatINR(matchedCatMrp.lastCycleStageSpend)})`
                          : ''}
                      </span>
                    </span>
                    <span className="mono-font fw-bold">
                      Cap &le; {formatINR(matchedCatMrp.suggestedCapPerDay)}/d
                    </span>
                  </div>
                )}
              </div>

              {/* Receipt / Bill Photo Attachment (Instant Vault Sync) */}
              <div className="glass-card p-2 mb-2">
                <input
                  ref={receiptFileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="d-none"
                  onChange={handleReceiptChange}
                />
                <div className="d-flex justify-content-between align-items-center">
                  <div className="d-flex align-items-center gap-1.5 text-truncate" style={{ maxWidth: '72%' }}>
                    <Camera size={14} className={receiptPreview ? 'text-emerald flex-shrink-0' : 'text-dim flex-shrink-0'} />
                    {receiptPreview ? (
                      <span className="text-emerald fs-8 fw-semibold text-truncate d-flex align-items-center gap-1">
                        <Check size={12} /> {receiptFileName || 'Bill photo attached'}
                      </span>
                    ) : (
                      <span className="text-dim fs-8">Bill Receipt (Optional)</span>
                    )}
                  </div>

                  {receiptPreview ? (
                    <div className="d-flex align-items-center gap-1.5 flex-shrink-0">
                      <img
                        src={receiptPreview}
                        alt="Receipt"
                        className="rounded-2 border border-white border-opacity-20"
                        style={{ width: '28px', height: '28px', objectFit: 'cover' }}
                      />
                      <button
                        type="button"
                        className="btn btn-sm btn-link text-danger p-0"
                        onClick={removeReceipt}
                        title="Remove photo"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary py-0.5 px-2 rounded-3 fs-8 text-light d-flex align-items-center gap-1 flex-shrink-0"
                      onClick={() => receiptFileInputRef.current?.click()}
                    >
                      <Camera size={12} />
                      <span>Attach</span>
                    </button>
                  )}
                </div>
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

              {/* Optional: Recurring Monthly Bill Toggle */}
              {!isEditMode && (
                <div className="glass-card p-2 mb-2 d-flex align-items-center justify-content-between">
                  <div className="d-flex align-items-center gap-1.5">
                    <Repeat size={14} className={isRecurringSubscription ? 'text-emerald' : 'text-dim'} />
                    <div>
                      <span className="fs-8 fw-bold text-white d-block">Monthly Recurring Bill</span>
                      <span className="fs-9 text-dim">
                        Auto-sync to Subscriptions (Day {new Date(expenseDate).getDate() || 1} monthly)
                      </span>
                    </div>
                  </div>
                  <div className="form-check form-switch m-0 p-0" style={{ minHeight: 'auto' }}>
                    <input
                      className="form-check-input ms-0"
                      type="checkbox"
                      role="switch"
                      checked={isRecurringSubscription}
                      onChange={e => {
                        setIsRecurringSubscription(e.target.checked);
                        haptics.light();
                      }}
                      style={{ cursor: 'pointer', width: '2.4em', height: '1.25em' }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Sticky Bottom Action Footer */}
            <div
              className="pt-1 border-top border-white border-opacity-10 mt-auto flex-shrink-0 d-flex align-items-center gap-2"
              style={{
                paddingBottom: 'max(6px, env(safe-area-inset-bottom, 6px))'
              }}
            >
              {isEditMode && expenseToEdit && onDelete && (
                <button
                  type="button"
                  aria-label="Delete transaction"
                  title="Delete transaction"
                  onClick={() => {
                    haptics.light();
                    onDelete(expenseToEdit.id);
                  }}
                  className="d-flex align-items-center justify-content-center gap-1.5 border-0 text-white cursor-pointer transition active:scale-95 flex-shrink-0 px-3"
                  style={{
                    height: '50px',
                    borderRadius: '12px',
                    fontSize: '14px',
                    fontWeight: 600,
                    background: 'rgba(244, 63, 94, 0.18)',
                    border: '1px solid rgba(244, 63, 94, 0.45)',
                    color: '#FB7185'
                  }}
                  disabled={isSubmitting}
                >
                  <Trash2 size={18} />
                  <span>Delete</span>
                </button>
              )}
              <button
                type="submit"
                className="flex-grow-1 d-flex align-items-center justify-content-center gap-2 border-0 text-white cursor-pointer transition active:scale-95 shadow-lg"
                style={{
                  height: '50px',
                  borderRadius: '12px',
                  fontSize: '16px',
                  fontWeight: 600,
                  background: isEditMode
                    ? 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)'
                    : 'linear-gradient(135deg, #30d158 0%, #249d42 100%)',
                  boxShadow: isEditMode
                    ? '0 4px 16px rgba(14, 165, 233, 0.4)'
                    : '0 4px 16px rgba(48, 209, 88, 0.4)',
                }}
                disabled={isSubmitting || numAmount <= 0}
              >
                <Check size={20} />
                <span>
                  {isSubmitting
                    ? 'Saving...'
                    : isEditMode
                    ? `Save Changes (${formatINR(numAmount)})`
                    : numAmount > 0
                    ? `Log ${formatINR(numAmount)} • ${selectedAccount ? selectedAccount.bankName : pmName}`
                    : 'Enter Amount'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
};
