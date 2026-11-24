import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Sparkles,
  X,
  CheckCircle2,
  ArrowRight,
  DollarSign,
  Tag,
  CreditCard,
  Landmark,
  Calendar,
  Volume2
} from 'lucide-react';
import { ExpenseCategory, BankAccount, PaymentMethod, CreateExpenseDTO, formatINR } from '@expense-tracker/shared';
import { SemanticTheme } from '../../theme/tokens';
import { haptics } from '../../utils/haptics';
import confetti from 'canvas-confetti';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSaveExpense: (dto: CreateExpenseDTO) => Promise<boolean>;
  categories: ExpenseCategory[];
  bankAccounts: BankAccount[];
  paymentMethods: PaymentMethod[];
  theme: SemanticTheme;
}

interface ParsedExpense {
  amount: number | null;
  description: string;
  categoryId: number;
  categoryName: string;
  categoryIcon: string;
  bankAccountId?: number;
  bankName?: string;
  paymentMethodId?: number;
  paymentMethodName?: string;
}

export const FastVoiceLoggerModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onSaveExpense,
  categories,
  bankAccounts,
  paymentMethods,
  theme,
}) => {
  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [recognitionError, setRecognitionError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const recognitionRef = useRef<any>(null);

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechSupported(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-IN'; // Indian English tailored for rupees/lakhs/brands

    recognition.onresult = (event: any) => {
      let currentTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        currentTranscript += event.results[i][0].transcript;
      }
      if (currentTranscript) {
        setInputText(currentTranscript);
      }
    };

    recognition.onerror = (event: any) => {
      console.warn('Speech recognition error:', event.error);
      setIsListening(false);
      if (event.error !== 'no-speech') {
        setRecognitionError(`Voice note: ${event.error}`);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {}
      }
    };
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) return;
    setRecognitionError(null);

    if (isListening) {
      haptics.light();
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      haptics.medium();
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch (err: any) {
        console.warn('Could not start recognition:', err);
        setIsListening(false);
      }
    }
  };

  // Natural Language Extraction Engine
  const parsed: ParsedExpense = React.useMemo(() => {
    const text = inputText.toLowerCase().trim();
    if (!text) {
      return {
        amount: null,
        description: '',
        categoryId: categories[0]?.id || 1,
        categoryName: categories[0]?.name || 'General',
        categoryIcon: categories[0]?.icon || '📦',
      };
    }

    // 1. Amount Extraction (handles '450', 'rs 450', '450 rupees', '₹1,200', '1200.50')
    let detectedAmount: number | null = null;
    const amountRegex = /(?:rs\.?|inr|₹|rupees?|bucks)?\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?)\s*(?:rs\.?|inr|rupees?|bucks)?/i;
    const match = text.match(amountRegex);
    if (match && match[1]) {
      const cleanNum = parseFloat(match[1].replace(/,/g, ''));
      if (!isNaN(cleanNum) && cleanNum > 0) {
        detectedAmount = cleanNum;
      }
    }

    // 2. Category Keyword Mapping
    let matchedCat = categories[0];
    const foodKeywords = ['swiggy', 'zomato', 'food', 'dinner', 'lunch', 'breakfast', 'chai', 'tea', 'coffee', 'cafe', 'restaurant', 'burger', 'pizza', 'dominos', 'mcdonalds', 'kfc', 'groceries', 'grocery', 'blinkit', 'zepto', 'instamart', 'supermarket', 'bakery', 'sweets'];
    const travelKeywords = ['uber', 'ola', 'auto', 'cab', 'taxi', 'rapido', 'petrol', 'fuel', 'diesel', 'cng', 'toll', 'parking', 'metro', 'train', 'flight', 'irctc', 'indigo'];
    const shoppingKeywords = ['amazon', 'flipkart', 'myntra', 'shopping', 'clothes', 'shoes', 'electronics', 'zara', 'h&m', 'mall', 't-shirt', 'apparel'];
    const billsKeywords = ['electricity', 'water', 'wifi', 'broadband', 'airtel', 'jio', 'recharge', 'gas', 'cylinder', 'maintenance', 'rent', 'maid', 'cook'];
    const entertainmentKeywords = ['netflix', 'spotify', 'movie', 'cinema', 'pvr', 'inox', 'theatre', 'bookmyshow', 'game', 'gaming', 'prime', 'hotstar', 'youtube'];
    const healthKeywords = ['medicine', 'doctor', 'hospital', 'clinic', 'pharmacy', 'apollo', 'tablet', 'medical', 'dentist', 'gym', 'fitness'];

    const findCategoryByKeywords = (keywords: string[]) => {
      const isKeywordPresent = keywords.some((kw) => text.includes(kw));
      if (!isKeywordPresent) return null;
      return categories.find((c) => {
        const name = c.name.toLowerCase();
        return keywords.some((kw) => name.includes(kw));
      }) || categories.find((c) => keywords.some((kw) => text.includes(kw)));
    };

    if (foodKeywords.some((k) => text.includes(k))) {
      matchedCat = categories.find((c) => c.name.toLowerCase().includes('food') || c.name.toLowerCase().includes('dining')) || matchedCat;
    } else if (travelKeywords.some((k) => text.includes(k))) {
      matchedCat = categories.find((c) => c.name.toLowerCase().includes('travel') || c.name.toLowerCase().includes('transport') || c.name.toLowerCase().includes('fuel')) || matchedCat;
    } else if (shoppingKeywords.some((k) => text.includes(k))) {
      matchedCat = categories.find((c) => c.name.toLowerCase().includes('shopping')) || matchedCat;
    } else if (billsKeywords.some((k) => text.includes(k))) {
      matchedCat = categories.find((c) => c.name.toLowerCase().includes('bill') || c.name.toLowerCase().includes('utilities')) || matchedCat;
    } else if (entertainmentKeywords.some((k) => text.includes(k))) {
      matchedCat = categories.find((c) => c.name.toLowerCase().includes('entertain')) || matchedCat;
    } else if (healthKeywords.some((k) => text.includes(k))) {
      matchedCat = categories.find((c) => c.name.toLowerCase().includes('health') || c.name.toLowerCase().includes('medical')) || matchedCat;
    } else {
      // Try exact category name match
      const directMatch = categories.find((c) => text.includes(c.name.toLowerCase()));
      if (directMatch) matchedCat = directMatch;
    }

    // 3. Bank Account Mapping
    let matchedBank: BankAccount | undefined = bankAccounts.find((b) => b.isPrimarySalary) || bankAccounts[0];
    for (const bank of bankAccounts) {
      const bName = bank.bankName.toLowerCase();
      if (text.includes(bName) || (bName.includes('hdfc') && text.includes('hdfc')) || (bName.includes('sbi') && text.includes('sbi')) || (bName.includes('icici') && text.includes('icici')) || (bName.includes('kotak') && text.includes('kotak')) || (bName.includes('axis') && text.includes('axis')) || (bName.includes('cash') && text.includes('cash'))) {
        matchedBank = bank;
        break;
      }
    }

    // 4. Payment Mode Mapping
    let matchedPayment = paymentMethods[0];
    if (text.includes('upi') || text.includes('gpay') || text.includes('phonepe') || text.includes('paytm') || text.includes('scan') || text.includes('qr')) {
      matchedPayment = paymentMethods.find((p) => p.name.toLowerCase().includes('upi')) || matchedPayment;
    } else if (text.includes('credit') || text.includes('card')) {
      matchedPayment = paymentMethods.find((p) => p.name.toLowerCase().includes('credit')) || matchedPayment;
    } else if (text.includes('debit')) {
      matchedPayment = paymentMethods.find((p) => p.name.toLowerCase().includes('debit')) || matchedPayment;
    } else if (text.includes('cash')) {
      matchedPayment = paymentMethods.find((p) => p.name.toLowerCase().includes('cash')) || matchedPayment;
    }

    // 5. Clean Description (Strip out amount tokens for a clean note)
    let cleanDesc = inputText
      .replace(/(?:rs\.?|inr|₹|rupees?|bucks)?\s*[0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?\s*(?:rs\.?|inr|rupees?|bucks)?/gi, '')
      .replace(/\s+(via|using|through|on|for|from|in)\s+/gi, ' ')
      .trim();

    if (!cleanDesc) {
      cleanDesc = matchedCat ? `${matchedCat.name} Expense` : 'Fast Entry';
    } else {
      cleanDesc = cleanDesc.charAt(0).toUpperCase() + cleanDesc.slice(1);
    }

    return {
      amount: detectedAmount,
      description: cleanDesc,
      categoryId: matchedCat?.id || 1,
      categoryName: matchedCat?.name || 'General',
      categoryIcon: matchedCat?.icon || '📦',
      bankAccountId: matchedBank?.id,
      bankName: matchedBank?.bankName,
      paymentMethodId: matchedPayment?.id,
      paymentMethodName: matchedPayment?.name,
    };
  }, [inputText, categories, bankAccounts, paymentMethods]);

  const handleConfirmLog = async () => {
    if (!parsed.amount || parsed.amount <= 0) {
      alert('Please state or type a valid amount (e.g. "Spent 350 on lunch via UPI")');
      return;
    }

    setIsSubmitting(true);
    haptics.medium();

    const todayStr = new Date().toISOString().split('T')[0];
    const dto: CreateExpenseDTO = {
      amount: parsed.amount,
      description: parsed.description,
      categoryId: parsed.categoryId,
      bankAccountId: parsed.bankAccountId,
      paymentMethodId: parsed.paymentMethodId || paymentMethods[0]?.id || 1,
      expenseDate: todayStr,
    };

    const success = await onSaveExpense(dto);
    setIsSubmitting(false);

    if (success) {
      haptics.success();
      try {
        confetti({
          particleCount: 35,
          spread: 60,
          origin: { y: 0.7 },
        });
      } catch {}
      setInputText('');
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center px-3"
      style={{
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        zIndex: 1050,
      }}
      onClick={onClose}
    >
      <div
        className="w-100 max-w-md rounded-3xl border shadow-2xl p-4 animate-scaleUp"
        style={{
          backgroundColor: theme.surfaceCard,
          borderColor: theme.borderHairline,
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
          maxWidth: '460px',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="d-flex align-items-center justify-content-between mb-3">
          <div className="d-flex align-items-center gap-2">
            <div
              className="w-8 h-8 rounded-xl d-flex align-items-center justify-content-center"
              style={{
                background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                color: '#FFFFFF',
              }}
            >
              <Sparkles size={16} />
            </div>
            <div>
              <h5 className="fs-6 fw-bold mb-0" style={{ color: theme.textPrimary }}>
                1-Second Fast Logger
              </h5>
              <span className="fs-9" style={{ color: theme.textMuted }}>
                Speak or type naturally — AI parses all details
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="btn btn-sm btn-link p-1 text-dim border-0"
            style={{ color: theme.textMuted }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Natural Language Input with Integrated Mic Button */}
        <div className="position-relative mb-3">
          <textarea
            rows={2}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder='e.g. "Spent 450 on Swiggy dinner via HDFC UPI" or "Paid 1200 petrol ICICI"'
            className="form-control"
            style={{
              backgroundColor: theme.surfaceSubtle,
              borderColor: isListening ? theme.statusSuccess : theme.borderHairline,
              color: theme.textPrimary,
              borderRadius: '16px',
              fontSize: '14px',
              fontWeight: 500,
              padding: '12px 48px 12px 14px',
              resize: 'none',
              boxShadow: isListening ? `0 0 0 3px ${theme.statusSuccess}25` : 'none',
              transition: 'all 0.2s ease',
            }}
          />

          {speechSupported && (
            <button
              type="button"
              onClick={toggleListening}
              className={`position-absolute top-50 translate-middle-y end-0 me-2.5 rounded-circle border-0 d-flex align-items-center justify-content-center cursor-pointer transition ${
                isListening ? 'animate-pulse' : ''
              }`}
              style={{
                width: '36px',
                height: '36px',
                backgroundColor: isListening ? theme.statusDanger : theme.accentPrimary,
                color: '#FFFFFF',
                boxShadow: isListening ? `0 0 12px ${theme.statusDanger}80` : '0 2px 6px rgba(0,0,0,0.2)',
              }}
              title={isListening ? 'Listening... Tap to stop' : 'Tap to speak your expense'}
            >
              {isListening ? <MicOff size={16} /> : <Mic size={16} />}
            </button>
          )}
        </div>

        {/* Listening Wave / Recognition Error */}
        {isListening && (
          <div className="d-flex align-items-center justify-content-center gap-2 mb-3 text-emerald fs-9 fw-semibold animate-pulse">
            <Volume2 size={14} />
            <span>Listening... Say amount, category and payment method</span>
          </div>
        )}

        {recognitionError && (
          <div className="mb-2 text-warning fs-9 text-center">
            {recognitionError}
          </div>
        )}

        {/* Live Extracted Smart Attributes Card */}
        <div
          className="rounded-2xl p-3 mb-3 border"
          style={{
            backgroundColor: theme.surfaceSubtle,
            borderColor: theme.borderHairline,
          }}
        >
          <div className="fs-9 fw-bold text-uppercase tracking-wider mb-2" style={{ color: theme.textMuted }}>
            Live AI Parsed Attributes
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
            {/* Amount */}
            <div
              className="p-2 rounded-xl border d-flex align-items-center gap-2"
              style={{
                backgroundColor: theme.surfaceCard,
                borderColor: parsed.amount ? `${theme.statusSuccess}40` : theme.borderHairline,
              }}
            >
              <div
                className="w-7 h-7 rounded-lg d-flex align-items-center justify-content-center shrink-0"
                style={{
                  backgroundColor: parsed.amount ? `${theme.statusSuccess}20` : `${theme.textMuted}15`,
                  color: parsed.amount ? theme.statusSuccess : theme.textMuted,
                }}
              >
                <DollarSign size={14} />
              </div>
              <div className="min-w-0">
                <div className="fs-9" style={{ color: theme.textMuted }}>Amount</div>
                <div className="fs-8 fw-bold truncate" style={{ color: parsed.amount ? theme.statusSuccess : theme.textMuted }}>
                  {parsed.amount ? formatINR(parsed.amount) : 'Not detected'}
                </div>
              </div>
            </div>

            {/* Category */}
            <div
              className="p-2 rounded-xl border d-flex align-items-center gap-2"
              style={{
                backgroundColor: theme.surfaceCard,
                borderColor: `${theme.accentPrimary}40`,
              }}
            >
              <div
                className="w-7 h-7 rounded-lg d-flex align-items-center justify-content-center shrink-0 text-sm"
                style={{
                  backgroundColor: `${theme.accentPrimary}20`,
                }}
              >
                {parsed.categoryIcon}
              </div>
              <div className="min-w-0">
                <div className="fs-9" style={{ color: theme.textMuted }}>Category</div>
                <div className="fs-8 fw-bold truncate" style={{ color: theme.textPrimary }}>
                  {parsed.categoryName}
                </div>
              </div>
            </div>

            {/* Bank Account */}
            <div
              className="p-2 rounded-xl border d-flex align-items-center gap-2"
              style={{
                backgroundColor: theme.surfaceCard,
                borderColor: theme.borderHairline,
              }}
            >
              <div
                className="w-7 h-7 rounded-lg d-flex align-items-center justify-content-center shrink-0"
                style={{
                  backgroundColor: `${theme.textSecondary}15`,
                  color: theme.textSecondary,
                }}
              >
                <Landmark size={14} />
              </div>
              <div className="min-w-0">
                <div className="fs-9" style={{ color: theme.textMuted }}>Bank Account</div>
                <div className="fs-8 fw-bold truncate" style={{ color: theme.textPrimary }}>
                  {parsed.bankName || 'Default'}
                </div>
              </div>
            </div>

            {/* Payment Method */}
            <div
              className="p-2 rounded-xl border d-flex align-items-center gap-2"
              style={{
                backgroundColor: theme.surfaceCard,
                borderColor: theme.borderHairline,
              }}
            >
              <div
                className="w-7 h-7 rounded-lg d-flex align-items-center justify-content-center shrink-0"
                style={{
                  backgroundColor: `${theme.textSecondary}15`,
                  color: theme.textSecondary,
                }}
              >
                <CreditCard size={14} />
              </div>
              <div className="min-w-0">
                <div className="fs-9" style={{ color: theme.textMuted }}>Payment Mode</div>
                <div className="fs-8 fw-bold truncate" style={{ color: theme.textPrimary }}>
                  {parsed.paymentMethodName || 'UPI'}
                </div>
              </div>
            </div>
          </div>

          {/* Description line */}
          <div className="mt-2 pt-2 border-top d-flex align-items-center justify-content-between text-[11px]" style={{ borderColor: theme.borderHairline }}>
            <span style={{ color: theme.textMuted }}>Note / Memo:</span>
            <span className="fw-semibold text-truncate ms-2" style={{ color: theme.textPrimary, maxWidth: '240px' }}>
              {parsed.description}
            </span>
          </div>
        </div>

        {/* Quick Example Presets */}
        <div className="d-flex align-items-center gap-1.5 overflow-x-auto pb-2 mb-3 scrollbar-none">
          <span className="fs-9 text-dim text-nowrap">Try:</span>
          {[
            '₹350 Swiggy biryani via UPI',
            '1200 Petrol Shell ICICI card',
            '649 Netflix subscription',
            '45 Chai and snack cash',
          ].map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                haptics.light();
                setInputText(sample);
              }}
              className="btn btn-sm py-0.5 px-2 rounded-pill fs-9 text-nowrap border-0"
              style={{
                backgroundColor: theme.surfaceSubtle,
                color: theme.textSecondary,
              }}
            >
              {sample}
            </button>
          ))}
        </div>

        {/* 1-Tap Action Button */}
        <button
          type="button"
          onClick={handleConfirmLog}
          disabled={!parsed.amount || isSubmitting}
          className="btn w-100 py-3 rounded-2xl fw-bold fs-7 d-flex align-items-center justify-content-center gap-2 border-0 cursor-pointer transition active:scale-[0.98]"
          style={{
            background: parsed.amount
              ? 'linear-gradient(135deg, #10B981 0%, #059669 100%)'
              : theme.surfaceSubtle,
            color: parsed.amount ? '#FFFFFF' : theme.textMuted,
            boxShadow: parsed.amount ? '0 8px 20px rgba(16, 185, 129, 0.4)' : 'none',
          }}
        >
          {isSubmitting ? (
            <span>Logging expense...</span>
          ) : (
            <>
              <CheckCircle2 size={18} />
              <span>
                {parsed.amount ? `Confirm & Log ${formatINR(parsed.amount)}` : 'Speak or Type an Expense'}
              </span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
