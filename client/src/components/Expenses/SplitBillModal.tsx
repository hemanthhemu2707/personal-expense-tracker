import React, { useState, useEffect } from 'react';
import { formatINR, BankAccount, ExpenseCategory } from '@expense-tracker/shared';
import { X, Users, QrCode, Share2, Check, Copy, ArrowRight, Sparkles, Plus, Minus, RotateCcw } from 'lucide-react';
import QRCode from 'qrcode';
import { haptics } from '../../utils/haptics';
import confetti from 'canvas-confetti';
import { safeShareText } from '../../services/shareService';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  bankAccounts?: BankAccount[];
  categories?: ExpenseCategory[];
  onLogExpense: (expense: { amount: number; description: string; categoryId: number; bankAccountId?: number; expenseDate: string }) => Promise<boolean>;
  initialAmount?: number;
}

export const SplitBillModal: React.FC<Props> = ({
  isOpen,
  onClose,
  bankAccounts = [],
  categories = [],
  onLogExpense,
  initialAmount
}) => {
  const [mode, setMode] = useState<'direct' | 'split'>('direct');
  const [totalAmount, setTotalAmount] = useState<string>(initialAmount ? initialAmount.toString() : '500');
  const [description, setDescription] = useState('Payment / Reimbursement');
  const [personCount, setPersonCount] = useState<number>(3);
  const [upiId, setUpiId] = useState<string>(() => localStorage.getItem('finTracker_my_upi') || 'hemanth@okhdfcbank');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [selectedBankId, setSelectedBankId] = useState<number | undefined>(bankAccounts[0]?.id);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number>(categories[0]?.id || 1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    localStorage.setItem('finTracker_my_upi', upiId);
  }, [upiId]);

  useEffect(() => {
    if (initialAmount && initialAmount > 0) {
      setTotalAmount(initialAmount.toString());
    }
  }, [initialAmount]);

  const numAmount = parseFloat(totalAmount) || 0;
  const targetAmount = mode === 'direct' ? numAmount : (numAmount > 0 ? Math.round((numAmount / personCount) * 100) / 100 : 0);

  // Generate UPI URI & QR Code
  useEffect(() => {
    if (targetAmount > 0 && upiId.trim()) {
      const upiUri = `upi://pay?pa=${encodeURIComponent(upiId.trim())}&pn=${encodeURIComponent('Hemanth')}&am=${targetAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(description.slice(0, 25))}`;
      QRCode.toDataURL(upiUri, {
        width: 200,
        margin: 1,
        color: { dark: '#0F172A', light: '#FFFFFF' }
      })
        .then(url => setQrDataUrl(url))
        .catch(() => setQrDataUrl(''));
    } else {
      setQrDataUrl('');
    }
  }, [targetAmount, upiId, description]);

  if (!isOpen) return null;

  const addPresetAmount = (preset: number) => {
    haptics.light();
    const current = parseFloat(totalAmount) || 0;
    setTotalAmount((current + preset).toString());
  };

  const handleShareWhatsApp = () => {
    haptics.light();
    const upiUri = `upi://pay?pa=${encodeURIComponent(upiId.trim())}&pn=Hemanth&am=${targetAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(description)}`;

    let text = '';
    if (mode === 'direct') {
      text = `👋 *Payment Request: ${description}*\n` +
        `💰 Amount: *${formatINR(targetAmount)}*\n` +
        `📲 UPI ID: \`${upiId}\`\n\n` +
        `🔗 *Tap to Pay directly:* ${upiUri}`;
    } else {
      text = `👋 *Bill Split: ${description}*\n` +
        `💰 Total Bill: ${formatINR(numAmount)}\n` +
        `👥 Persons: ${personCount}\n` +
        `👉 *Your Share: ${formatINR(targetAmount)}*\n\n` +
        `📲 UPI ID: \`${upiId}\`\n` +
        `🔗 *Tap to Pay:* ${upiUri}`;
    }

    safeShareText(`Bill Split: ${description}`, text);
  };

  const handleCopyUPI = () => {
    navigator.clipboard.writeText(upiId);
    setCopiedLink(true);
    haptics.success();
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleLogMyShare = async () => {
    if (targetAmount <= 0) return;
    setIsSubmitting(true);
    haptics.medium();

    const todayStr = new Date().toISOString().split('T')[0];
    const logDesc = mode === 'direct'
      ? description
      : `${description} (My 1/${personCount} Share)`;

    const success = await onLogExpense({
      amount: targetAmount,
      description: logDesc,
      categoryId: selectedCategoryId,
      bankAccountId: selectedBankId,
      expenseDate: todayStr
    });

    setIsSubmitting(false);
    if (success) {
      haptics.success();
      try {
        confetti({ particleCount: 40, spread: 70, origin: { y: 0.6 } });
      } catch {}
      onClose();
    }
  };

  return (
    <div className="ios-modal-backdrop" onClick={onClose}>
      <div
        className="ios-modal-sheet animate-slideUpSpring d-flex flex-column"
        style={{
          maxWidth: '480px',
          width: '100%',
          maxHeight: 'min(94vh, 720px)',
          padding: '14px 18px max(24px, env(safe-area-inset-bottom, 24px))'
        }}
        onClick={e => e.stopPropagation()}
      >
        <div className="ios-grab-handle flex-shrink-0" />

        {/* Header (44px min touch target compliant) */}
        <div className="d-flex align-items-center justify-content-between pb-3 mb-3 border-bottom" style={{ borderColor: 'var(--ios-border-hairline, #1F2937)' }}>
          <div className="d-flex align-items-center gap-3">
            <div
              className="d-flex align-items-center justify-content-center text-white flex-shrink-0"
              style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)' }}
            >
              <QrCode size={20} />
            </div>
            <div>
              <span className="fw-bold d-block" style={{ fontSize: '18px', lineHeight: '24px', color: 'var(--ios-text-primary, #F8FAFC)' }}>
                {mode === 'direct' ? 'Instant UPI Payment QR' : 'Split Bill & Group Expense'}
              </span>
              <span className="text-dim" style={{ fontSize: '14px', lineHeight: '20px' }}>Scan &amp; pay with GPay, PhonePe or Paytm</span>
            </div>
          </div>
          <button
            type="button"
            className="d-flex align-items-center justify-content-center rounded-full border-0 cursor-pointer text-dim"
            style={{ width: '44px', height: '44px', backgroundColor: 'var(--ios-surface-subtle, #1E293B)' }}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        {/* Mode Selector Segmented Tabs */}
        <div
          className="d-flex p-1 rounded-3 mb-3 border"
          style={{
            backgroundColor: 'var(--ios-surface-subtle, #1E293B)',
            borderColor: 'var(--ios-border-hairline, #1F2937)'
          }}
        >
          <button
            type="button"
            className={`btn btn-sm flex-1 py-1.5 rounded-2 fs-8 fw-semibold border-0 cursor-pointer transition ${
              mode === 'direct'
                ? 'btn-success text-white shadow-sm'
                : 'text-dim bg-transparent'
            }`}
            onClick={() => {
              haptics.light();
              setMode('direct');
              setDescription('Personal Payment');
            }}
          >
            Direct Pay QR
          </button>
          <button
            type="button"
            className={`btn btn-sm flex-1 py-1.5 rounded-2 fs-8 fw-semibold border-0 cursor-pointer transition ${
              mode === 'split'
                ? 'btn-success text-white shadow-sm'
                : 'text-dim bg-transparent'
            }`}
            onClick={() => {
              haptics.light();
              setMode('split');
              setDescription('Dinner / Food Split');
            }}
          >
            Group Bill Split
          </button>
        </div>

        <div className="overflow-y-auto pe-1 flex-grow-1 no-scrollbar" style={{ minHeight: 0 }}>
          {/* 1. HERO AMOUNT ENTRY BOX */}
          <div
            className="p-3 rounded-4 border mb-3 text-center"
            style={{
              backgroundColor: 'var(--ios-surface-card, #111827)',
              borderColor: 'var(--ios-border-hairline, #1F2937)'
            }}
          >
            <label className="text-dim fs-9 fw-bold text-uppercase d-block mb-1">
              {mode === 'direct' ? 'Requested Amount' : 'Total Bill Amount'}
            </label>
            <div className="d-flex align-items-center justify-content-center gap-1 my-1">
              <span className="fs-3 fw-bold" style={{ color: 'var(--ios-accent-primary, #6366F1)' }}>₹</span>
              <input
                type="number"
                className="form-control border-0 text-center fw-bold fs-2 p-0 shadow-none mono-font"
                style={{
                  maxWidth: '220px',
                  backgroundColor: 'transparent',
                  color: 'var(--ios-text-primary, #F8FAFC)',
                  fontVariantNumeric: 'tabular-nums'
                }}
                placeholder="0"
                value={totalAmount}
                onChange={e => setTotalAmount(e.target.value)}
                autoFocus
              />
            </div>

            {/* Quick Amount Preset Chips */}
            <div className="d-flex flex-wrap justify-content-center gap-1.5 mt-2">
              {[100, 250, 500, 1000, 2000].map(amt => (
                <button
                  key={amt}
                  type="button"
                  className="btn btn-sm px-2.5 py-1 rounded-pill fs-9 fw-semibold border transition active:scale-95"
                  style={{
                    backgroundColor: 'var(--ios-surface-subtle, #1E293B)',
                    borderColor: 'var(--ios-border-hairline, #1F2937)',
                    color: 'var(--ios-text-secondary, #94A3B8)'
                  }}
                  onClick={() => addPresetAmount(amt)}
                >
                  +₹{amt >= 1000 ? `${amt / 1000}k` : amt}
                </button>
              ))}
              <button
                type="button"
                className="btn btn-sm px-2.5 py-1 rounded-pill fs-9 fw-semibold border text-danger transition active:scale-95"
                style={{
                  backgroundColor: 'var(--ios-surface-subtle, #1E293B)',
                  borderColor: 'var(--ios-border-hairline, #1F2937)'
                }}
                onClick={() => {
                  haptics.light();
                  setTotalAmount('0');
                }}
                title="Reset amount"
              >
                <RotateCcw size={11} /> Clear
              </button>
            </div>
          </div>

          {/* 2. GROUP SPLIT PEOPLE COUNTER (Only in Split mode) */}
          {mode === 'split' && (
            <div
              className="p-3 rounded-4 border mb-3 d-flex align-items-center justify-content-between"
              style={{
                backgroundColor: 'var(--ios-surface-card, #111827)',
                borderColor: 'var(--ios-border-hairline, #1F2937)'
              }}
            >
              <div>
                <span className="fs-8 fw-bold d-block" style={{ color: 'var(--ios-text-primary, #F8FAFC)' }}>
                  Number of People
                </span>
                <span className="text-dim fs-9">Splitting bill equally</span>
              </div>

              <div className="d-flex align-items-center gap-2">
                <button
                  type="button"
                  className="btn btn-sm d-flex align-items-center justify-content-center p-2 rounded-circle border transition active:scale-90"
                  style={{
                    width: '32px',
                    height: '32px',
                    backgroundColor: 'var(--ios-surface-subtle, #1E293B)',
                    borderColor: 'var(--ios-border-hairline, #1F2937)',
                    color: 'var(--ios-text-primary, #F8FAFC)'
                  }}
                  onClick={() => {
                    haptics.light();
                    setPersonCount(Math.max(2, personCount - 1));
                  }}
                >
                  <Minus size={14} />
                </button>

                <span className="fs-6 fw-bold mono-font px-2" style={{ color: 'var(--ios-text-primary, #F8FAFC)' }}>
                  {personCount}
                </span>

                <button
                  type="button"
                  className="btn btn-sm d-flex align-items-center justify-content-center p-2 rounded-circle border transition active:scale-90"
                  style={{
                    width: '32px',
                    height: '32px',
                    backgroundColor: 'var(--ios-surface-subtle, #1E293B)',
                    borderColor: 'var(--ios-border-hairline, #1F2937)',
                    color: 'var(--ios-text-primary, #F8FAFC)'
                  }}
                  onClick={() => {
                    haptics.light();
                    setPersonCount(personCount + 1);
                  }}
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>
          )}

          {/* 3. DESCRIPTION & UPI ID INPUTS (Rule 4: Standard 50px input height, 16px font size) */}
          <div className="d-flex flex-column gap-3 mb-3">
            <div>
              <label style={{ fontSize: '12px', lineHeight: '16px', fontWeight: 600, color: 'var(--ios-text-secondary, #94A3B8)', display: 'block', marginBottom: '8px', textTransform: 'uppercase' }}>
                Description / Note
              </label>
              <input
                type="text"
                className="form-control"
                style={{
                  height: '50px',
                  backgroundColor: 'var(--ios-surface-card, #111827)',
                  borderColor: 'var(--ios-border-hairline, #1F2937)',
                  color: 'var(--ios-text-primary, #F8FAFC)',
                  borderRadius: '12px',
                  fontSize: '16px', // Rule 2: Minimum 16px
                  padding: '0 16px',
                }}
                placeholder="e.g. Dinner, Groceries, Movie"
                value={description}
                onChange={e => setDescription(e.target.value)}
              />
            </div>

            <div>
              <label style={{ fontSize: '12px', lineHeight: '16px', fontWeight: 600, color: 'var(--ios-text-secondary, #94A3B8)', display: 'block', marginBottom: '8px', textTransform: 'uppercase' }}>
                Receiving UPI ID
              </label>
              <div className="d-flex gap-2">
                <input
                  type="text"
                  className="form-control mono-font flex-1"
                  style={{
                    height: '50px',
                    backgroundColor: 'var(--ios-surface-card, #111827)',
                    borderColor: 'var(--ios-border-hairline, #1F2937)',
                    color: 'var(--ios-text-primary, #F8FAFC)',
                    borderRadius: '12px',
                    fontSize: '16px', // Rule 2: Minimum 16px
                    padding: '0 16px',
                  }}
                  placeholder="yourname@okhdfcbank"
                  value={upiId}
                  onChange={e => setUpiId(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-outline-secondary d-flex align-items-center gap-1.5 flex-shrink-0"
                  style={{
                    height: '50px',
                    padding: '0 16px',
                    borderRadius: '12px',
                    fontSize: '14px',
                    fontWeight: 600,
                  }}
                  onClick={handleCopyUPI}
                  title="Copy UPI ID"
                >
                  {copiedLink ? <Check size={16} className="text-success" /> : <Copy size={16} />}
                  <span>{copiedLink ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* 4. INSTANT HIGH-RES UPI QR CODE CARD */}
          {targetAmount > 0 && (
            <div
              className="p-3 mb-3 border animate-fadeIn text-center"
              style={{
                backgroundColor: 'var(--ios-surface-card, #111827)',
                borderColor: 'var(--ios-border-hairline, #1F2937)',
                borderRadius: '16px',
              }}
            >
              <div className="d-flex justify-content-between align-items-center mb-2 px-1">
                <span className="text-dim fs-9 fw-bold text-uppercase">
                  {mode === 'direct' ? 'Amount to Scan & Pay' : 'Per-Person Share'}
                </span>
                <strong className="text-emerald fs-4 mono-font" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatINR(targetAmount)}
                </strong>
              </div>

              {/* QR Image Container */}
              {qrDataUrl && (
                <div
                  className="d-flex flex-column align-items-center justify-content-center p-3 my-2 rounded-3 mx-auto shadow-sm"
                  style={{ backgroundColor: '#FFFFFF', maxWidth: '220px' }}
                >
                  <img src={qrDataUrl} alt="UPI QR" style={{ width: '170px', height: '170px', display: 'block' }} />
                  <span className="fs-9 fw-bold text-dark mt-2">Scan with GPay, PhonePe or Paytm</span>
                  <span className="mono-font fs-9 text-muted">{upiId}</span>
                </div>
              )}

              {/* Action Buttons (Rule 4: Standard button height 50px, full-width, 16px bold text) */}
              <div className="d-flex flex-column gap-2.5 mt-3">
                <button
                  type="button"
                  className="w-100 d-flex align-items-center justify-content-center gap-2 border-0 text-white cursor-pointer transition active:scale-95 shadow-sm"
                  onClick={handleShareWhatsApp}
                  style={{
                    height: '50px',
                    borderRadius: '12px',
                    fontSize: '16px',
                    fontWeight: 600,
                    background: '#25D366',
                  }}
                >
                  <Share2 size={18} />
                  <span>Share Request on WhatsApp</span>
                </button>

                <button
                  type="button"
                  className="w-100 btn btn-outline-success d-flex align-items-center justify-content-center gap-2 cursor-pointer transition active:scale-95"
                  onClick={handleLogMyShare}
                  disabled={isSubmitting}
                  style={{
                    height: '50px',
                    borderRadius: '12px',
                    fontSize: '16px',
                    fontWeight: 600,
                  }}
                >
                  <Check size={18} />
                  <span>{isSubmitting ? 'Logging...' : `Log ${formatINR(targetAmount)} to Expenses`}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
