import React, { useState, useEffect, useRef } from 'react';
import { formatINR, BankAccount, ExpenseCategory } from '@expense-tracker/shared';
import { X, Users, QrCode, Share2, Check, ArrowRight, Sparkles, Copy } from 'lucide-react';
import QRCode from 'qrcode';
import { haptics } from '../../utils/haptics';
import confetti from 'canvas-confetti';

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
  const [totalAmount, setTotalAmount] = useState(initialAmount ? initialAmount.toString() : '');
  const [description, setDescription] = useState('Dinner / Food Split');
  const [personCount, setPersonCount] = useState('3');
  const [upiId, setUpiId] = useState(() => localStorage.getItem('finTracker_my_upi') || 'hemanth@okhdfcbank');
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

  const numTotal = parseFloat(totalAmount) || 0;
  const numPersons = Math.max(1, parseInt(personCount) || 1);
  const splitAmount = numTotal > 0 ? Math.round((numTotal / numPersons) * 100) / 100 : 0;

  // Generate UPI URI & QR Code
  useEffect(() => {
    if (splitAmount > 0 && upiId.trim()) {
      const upiUri = `upi://pay?pa=${encodeURIComponent(upiId.trim())}&pn=${encodeURIComponent('Hemanth')}&am=${splitAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(description.slice(0, 25))}`;
      QRCode.toDataURL(upiUri, { width: 180, margin: 1, color: { dark: '#000000', light: '#ffffff' } })
        .then(url => setQrDataUrl(url))
        .catch(() => setQrDataUrl(''));
    } else {
      setQrDataUrl('');
    }
  }, [splitAmount, upiId, description]);

  if (!isOpen) return null;

  const handleShareWhatsApp = () => {
    haptics.light();
    const upiUri = `upi://pay?pa=${encodeURIComponent(upiId.trim())}&pn=Hemanth&am=${splitAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(description)}`;
    const text = `👋 *Bill Split: ${description}*\n` +
      `💰 Total Bill: ${formatINR(numTotal)}\n` +
      `👥 People: ${numPersons}\n` +
      `👉 *Your Share: ${formatINR(splitAmount)}*\n\n` +
      `📲 *Pay via UPI:* \`${upiId}\`\n` +
      `🔗 *Tap to Pay:* ${upiUri}`;

    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
  };

  const handleCopyUPI = () => {
    navigator.clipboard.writeText(upiId);
    setCopiedLink(true);
    haptics.success();
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleLogMyShare = async () => {
    if (splitAmount <= 0) return;
    setIsSubmitting(true);
    haptics.medium();

    const todayStr = new Date().toISOString().split('T')[0];
    const success = await onLogExpense({
      amount: splitAmount,
      description: `${description} (My 1/${numPersons} Share)`,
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
          padding: '12px 16px max(24px, env(safe-area-inset-bottom, 24px))'
        }}
        onClick={e => e.stopPropagation()}
      >
        <div className="ios-grab-handle flex-shrink-0" />

        {/* Header */}
        <div className="d-flex align-items-center justify-content-between pb-2 mb-2 border-bottom border-white border-opacity-10">
          <div className="d-flex align-items-center gap-2">
            <div
              className="rounded-3 d-flex align-items-center justify-content-center text-white flex-shrink-0"
              style={{ width: '36px', height: '36px', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)' }}
            >
              <Users size={18} />
            </div>
            <div>
              <span className="text-white fw-bold fs-7 d-block">Split Bill & Group Expense</span>
              <span className="text-dim fs-8">Instant split with UPI QR code & WhatsApp share</span>
            </div>
          </div>
          <button type="button" className="btn btn-sm btn-link text-dim p-1" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="overflow-y-auto pe-1 flex-grow-1 no-scrollbar" style={{ minHeight: 0 }}>
          {/* Inputs */}
        <div className="d-flex flex-column gap-2 mb-3">
          <div>
            <label className="text-dim fs-9 fw-bold text-uppercase d-block mb-1">Total Bill Amount (₹)</label>
            <div className="d-flex align-items-center position-relative">
              <span className="position-absolute start-0 ps-3 text-emerald fw-bold fs-5">₹</span>
              <input
                type="number"
                className="ios-input p-2 ps-5 rounded-3 fs-6 w-100 text-white mono-font fw-bold"
                placeholder="0"
                value={totalAmount}
                onChange={e => setTotalAmount(e.target.value)}
                autoFocus
              />
            </div>
          </div>

          <div className="row g-2">
            <div className="col-8">
              <label className="text-dim fs-9 fw-bold text-uppercase d-block mb-1">Description / Event</label>
              <input
                type="text"
                className="ios-input p-2 rounded-3 fs-8 w-100 text-white"
                placeholder="e.g. Dinner, Groceries"
                value={description}
                onChange={e => setDescription(e.target.value)}
              />
            </div>
            <div className="col-4">
              <label className="text-dim fs-9 fw-bold text-uppercase d-block mb-1">People</label>
              <input
                type="number"
                min="1"
                className="ios-input p-2 rounded-3 fs-8 w-100 text-white mono-font fw-bold text-center"
                value={personCount}
                onChange={e => setPersonCount(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="text-dim fs-9 fw-bold text-uppercase d-block mb-1">Your Receiving UPI ID</label>
            <div className="d-flex gap-1.5">
              <input
                type="text"
                className="ios-input p-2 rounded-3 fs-8 w-100 text-white mono-font"
                placeholder="yourname@okhdfcbank"
                value={upiId}
                onChange={e => setUpiId(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary py-1 px-2.5 rounded-3 fs-8 d-flex align-items-center gap-1 flex-shrink-0"
                onClick={handleCopyUPI}
                title="Copy UPI ID"
              >
                {copiedLink ? <Check size={13} className="text-success" /> : <Copy size={13} />}
                <span>{copiedLink ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Calculated Result Card */}
        {splitAmount > 0 && (
          <div
            className="p-3 mb-3 rounded-4 animate-fadeIn"
            style={{
              background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, rgba(15, 23, 42, 0.8) 100%)',
              border: '1px solid rgba(16, 185, 129, 0.35)'
            }}
          >
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="text-dim fs-8 fw-bold text-uppercase">Per-Person Split</span>
              <strong className="text-emerald fs-4 mono-font">{formatINR(splitAmount)} <span className="fs-9 text-dim">each</span></strong>
            </div>

            {/* UPI QR Display */}
            {qrDataUrl && (
              <div className="d-flex flex-column align-items-center justify-content-center p-2.5 my-2 rounded-3 bg-white bg-opacity-95 text-dark shadow-sm">
                <img src={qrDataUrl} alt="UPI QR" style={{ width: '140px', height: '140px' }} />
                <span className="fs-9 text-dark fw-bold mt-1">Scan using GPay, PhonePe, or Paytm</span>
                <span className="mono-font fs-9 text-muted">{upiId}</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="d-flex flex-column gap-2 mt-2">
              <button
                type="button"
                className="btn btn-success py-2 px-3 rounded-3 fs-8 fw-bold d-flex align-items-center justify-content-center gap-1.5 shadow-sm"
                onClick={handleShareWhatsApp}
                style={{ background: '#25D366', border: 'none' }}
              >
                <Share2 size={14} />
                <span>Share Split & UPI Request on WhatsApp</span>
              </button>

              <button
                type="button"
                className="btn btn-outline-light py-2 px-3 rounded-3 fs-8 fw-bold d-flex align-items-center justify-content-center gap-1.5"
                onClick={handleLogMyShare}
                disabled={isSubmitting}
              >
                <Check size={14} className="text-emerald" />
                <span>{isSubmitting ? 'Logging...' : `Log My Share (${formatINR(splitAmount)}) to Expenses`}</span>
              </button>
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  );
};
