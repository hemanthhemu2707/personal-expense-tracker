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
        backgroundColor: 'rgba(9, 13, 22, 0.75)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        zIndex: 1050,
      }}
      onClick={onClose}
    >
      <div
        className="w-100 border shadow-2xl animate-scaleUp"
        style={{
          backgroundColor: theme.surfaceCard,
          borderColor: theme.borderHairline,
          borderRadius: '20px',
          padding: '20px',
          maxWidth: '480px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header (8pt rhythm & 44px min touch target) */}
        <div className="d-flex align-items-center justify-content-between mb-4">
          <div className="d-flex align-items-center gap-3">
            <div
              className="d-flex align-items-center justify-content-center text-white flex-shrink-0"
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
              }}
            >
              <Sparkles size={20} />
            </div>
            <div>
              <h3
                className="mb-0"
                style={{
                  fontSize: '18px',
                  lineHeight: '24px',
                  fontWeight: 600,
                  color: theme.textPrimary,
                }}
              >
                Voice &amp; AI Quick Logger
              </h3>
              <p
                className="mb-0"
                style={{
                  fontSize: '14px',
                  lineHeight: '20px',
                  fontWeight: 400,
                  color: theme.textSecondary,
                }}
              >
                Speak or type naturally — AI parses details instantly
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="d-flex align-items-center justify-content-center rounded-full border-0 cursor-pointer transition active:scale-90"
            style={{
              width: '44px',
              height: '44px',
              backgroundColor: theme.surfaceSubtle,
              color: theme.textSecondary,
            }}
            title="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        {/* Natural Language Input with Integrated 44px Mic Button */}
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
              borderRadius: '12px',
              fontSize: '16px', // Rule 2: Minimum 16px to prevent iOS auto-zoom
              lineHeight: '24px',
              fontWeight: 400,
              padding: '14px 54px 14px 16px',
              resize: 'none',
              minHeight: '84px',
              boxShadow: isListening ? `0 0 0 3px ${theme.statusSuccess}25` : 'none',
              transition: 'all 0.2s ease',
            }}
          />

          {speechSupported && (
            <button
              type="button"
              onClick={toggleListening}
              className={`position-absolute top-50 translate-middle-y end-0 me-2 border-0 d-flex align-items-center justify-content-center cursor-pointer transition ${
                isListening ? 'animate-pulse' : 'active:scale-95'
              }`}
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                backgroundColor: isListening ? theme.statusDanger : theme.accentPrimary,
                color: '#FFFFFF',
                boxShadow: isListening ? `0 0 14px ${theme.statusDanger}80` : '0 2px 8px rgba(0,0,0,0.2)',
              }}
              title={isListening ? 'Listening... Tap to stop' : 'Tap to speak your expense'}
            >
              {isListening ? <MicOff size={20} /> : <Mic size={20} />}
            </button>
          )}
        </div>

        {/* Listening Wave / Recognition Error */}
        {isListening && (
          <div
            className="d-flex align-items-center justify-content-center gap-2 mb-3 fw-semibold animate-pulse"
            style={{
              fontSize: '14px',
              lineHeight: '20px',
              color: theme.statusSuccess,
            }}
          >
            <Volume2 size={16} />
            <span>Listening... Say amount, category and payment mode</span>
          </div>
        )}

        {recognitionError && (
          <div
            className="mb-3 text-center"
            style={{
              fontSize: '14px',
              lineHeight: '20px',
              color: theme.statusWarning,
            }}
          >
            {recognitionError}
          </div>
        )}

        {/* Live Extracted Smart Attributes Card (Concentric 12px radius, 16px padding) */}
        <div
          className="border mb-4"
          style={{
            backgroundColor: theme.surfaceSubtle,
            borderColor: theme.borderHairline,
            borderRadius: '12px',
            padding: '16px',
          }}
        >
          <div
            className="d-flex align-items-center justify-content-between mb-3"
            style={{
              fontSize: '12px',
              lineHeight: '16px',
              fontWeight: 600,
              letterSpacing: '0.5px',
              color: theme.textSecondary,
              textTransform: 'uppercase',
            }}
          >
            <span>Live AI Parsed Attributes</span>
            {parsed.amount ? (
              <span className="badge rounded-pill" style={{ backgroundColor: `${theme.statusSuccess}20`, color: theme.statusSuccess, fontSize: '11px', padding: '4px 8px' }}>
                ✓ Ready to Log
              </span>
            ) : (
              <span className="badge rounded-pill" style={{ backgroundColor: `${theme.textMuted}20`, color: theme.textMuted, fontSize: '11px', padding: '4px 8px' }}>
                Awaiting Amount
              </span>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
            {/* Amount */}
            <div
              className="border d-flex align-items-center gap-2.5 px-3"
              style={{
                backgroundColor: theme.surfaceCard,
                borderColor: parsed.amount ? `${theme.statusSuccess}50` : theme.borderHairline,
                borderRadius: '10px',
                height: '50px',
              }}
            >
              <div
                className="rounded-lg d-flex align-items-center justify-content-center flex-shrink-0"
                style={{
                  width: '32px',
                  height: '32px',
                  backgroundColor: parsed.amount ? `${theme.statusSuccess}20` : `${theme.textMuted}15`,
                  color: parsed.amount ? theme.statusSuccess : theme.textMuted,
                }}
              >
                <DollarSign size={18} />
              </div>
              <div className="min-w-0">
                <div style={{ fontSize: '11px', lineHeight: '14px', fontWeight: 600, color: theme.textMuted }}>Amount</div>
                <div className="text-truncate fw-bold" style={{ fontSize: '14px', lineHeight: '20px', color: parsed.amount ? theme.statusSuccess : theme.textMuted }}>
                  {parsed.amount ? formatINR(parsed.amount) : 'Not detected'}
                </div>
              </div>
            </div>

            {/* Category */}
            <div
              className="border d-flex align-items-center gap-2.5 px-3"
              style={{
                backgroundColor: theme.surfaceCard,
                borderColor: `${theme.accentPrimary}40`,
                borderRadius: '10px',
                height: '50px',
              }}
            >
              <div
                className="rounded-lg d-flex align-items-center justify-content-center flex-shrink-0"
                style={{
                  width: '32px',
                  height: '32px',
                  backgroundColor: `${theme.accentPrimary}20`,
                  fontSize: '16px',
                }}
              >
                {parsed.categoryIcon}
              </div>
              <div className="min-w-0">
                <div style={{ fontSize: '11px', lineHeight: '14px', fontWeight: 600, color: theme.textMuted }}>Category</div>
                <div className="text-truncate fw-bold" style={{ fontSize: '14px', lineHeight: '20px', color: theme.textPrimary }}>
                  {parsed.categoryName}
                </div>
              </div>
            </div>

            {/* Bank Account */}
            <div
              className="border d-flex align-items-center gap-2.5 px-3"
              style={{
                backgroundColor: theme.surfaceCard,
                borderColor: theme.borderHairline,
                borderRadius: '10px',
                height: '50px',
              }}
            >
              <div
                className="rounded-lg d-flex align-items-center justify-content-center flex-shrink-0"
                style={{
                  width: '32px',
                  height: '32px',
                  backgroundColor: `${theme.textSecondary}15`,
                  color: theme.textSecondary,
                }}
              >
                <Landmark size={18} />
              </div>
              <div className="min-w-0">
                <div style={{ fontSize: '11px', lineHeight: '14px', fontWeight: 600, color: theme.textMuted }}>Bank Account</div>
                <div className="text-truncate fw-bold" style={{ fontSize: '14px', lineHeight: '20px', color: theme.textPrimary }}>
                  {parsed.bankName || 'Default'}
                </div>
              </div>
            </div>

            {/* Payment Method */}
            <div
              className="border d-flex align-items-center gap-2.5 px-3"
              style={{
                backgroundColor: theme.surfaceCard,
                borderColor: theme.borderHairline,
                borderRadius: '10px',
                height: '50px',
              }}
            >
              <div
                className="rounded-lg d-flex align-items-center justify-content-center flex-shrink-0"
                style={{
                  width: '32px',
                  height: '32px',
                  backgroundColor: `${theme.textSecondary}15`,
                  color: theme.textSecondary,
                }}
              >
                <CreditCard size={18} />
              </div>
              <div className="min-w-0">
                <div style={{ fontSize: '11px', lineHeight: '14px', fontWeight: 600, color: theme.textMuted }}>Payment Mode</div>
                <div className="text-truncate fw-bold" style={{ fontSize: '14px', lineHeight: '20px', color: theme.textPrimary }}>
                  {parsed.paymentMethodName || 'UPI'}
                </div>
              </div>
            </div>
          </div>

          {/* Description line */}
          <div
            className="mt-3 pt-2.5 border-top d-flex align-items-center justify-content-between"
            style={{ borderColor: theme.borderHairline }}
          >
            <span style={{ fontSize: '12px', lineHeight: '16px', color: theme.textMuted, fontWeight: 500 }}>Note / Memo:</span>
            <span
              className="fw-semibold text-truncate ms-2"
              style={{ fontSize: '14px', lineHeight: '20px', color: theme.textPrimary, maxWidth: '280px' }}
            >
              {parsed.description}
            </span>
          </div>
        </div>

        {/* Quick Example Presets (8pt horizontal pill rhythm) */}
        <div className="d-flex align-items-center gap-2 overflow-x-auto pb-2 mb-4 scrollbar-none">
          <span
            style={{
              fontSize: '12px',
              lineHeight: '16px',
              fontWeight: 600,
              color: theme.textMuted,
              whiteSpace: 'nowrap',
            }}
          >
            Try:
          </span>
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
              className="border-0 cursor-pointer transition active:scale-95"
              style={{
                height: '32px',
                padding: '0 12px',
                borderRadius: '9999px',
                backgroundColor: theme.surfaceSubtle,
                color: theme.textSecondary,
                fontSize: '12px',
                lineHeight: '16px',
                fontWeight: 500,
                whiteSpace: 'nowrap',
              }}
            >
              {sample}
            </button>
          ))}
        </div>

        {/* Primary 50px Full-Width Action Button (Rule 4: Standard button height 50px, 16px bold text) */}
        <button
          type="button"
          onClick={handleConfirmLog}
          disabled={!parsed.amount || isSubmitting}
          className="d-flex align-items-center justify-content-center gap-2 border-0 cursor-pointer transition active:scale-[0.98]"
          style={{
            height: '50px',
            width: '100%',
            borderRadius: '12px',
            fontSize: '16px',
            lineHeight: '24px',
            fontWeight: 600,
            background: parsed.amount
              ? 'linear-gradient(135deg, #10B981 0%, #059669 100%)'
              : theme.surfaceSubtle,
            color: parsed.amount ? '#FFFFFF' : theme.textMuted,
            boxShadow: parsed.amount ? '0 4px 16px rgba(16, 185, 129, 0.35)' : 'none',
          }}
        >
          {isSubmitting ? (
            <span>Logging expense...</span>
          ) : (
            <>
              <CheckCircle2 size={20} />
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
