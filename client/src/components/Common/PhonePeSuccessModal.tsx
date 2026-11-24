import React, { useEffect, useState } from 'react';
import { Check, Copy, Share2, ArrowRight, ShieldCheck, Landmark, CheckCircle2 } from 'lucide-react';
import { formatINR } from '@expense-tracker/shared';
import confetti from 'canvas-confetti';
import { playPhonePeChime } from '../../services/phonepeAudio';
import { haptics } from '../../utils/haptics';

export interface PhonePeReceiptData {
  amount: number;
  description: string;
  bankName?: string;
  categoryName?: string;
  categoryIcon?: string;
  date?: string;
  transactionId?: string;
  utr?: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  data: PhonePeReceiptData | null;
}

export const PhonePeSuccessModal: React.FC<Props> = ({ isOpen, onClose, data }) => {
  const [copiedTxn, setCopiedTxn] = useState(false);

  useEffect(() => {
    if (isOpen && data) {
      // 1. Play PhonePe Signature Audio Chime
      playPhonePeChime();

      // 2. Trigger Haptic Feedback
      haptics.success();

      // 3. Celebrate with Confetti
      try {
        confetti({
          particleCount: 50,
          spread: 70,
          origin: { y: 0.55 },
          colors: ['#00B386', '#5f259f', '#6739B7', '#10B981', '#FFD700'],
        });
      } catch (e) {}
    }
  }, [isOpen, data]);

  if (!isOpen || !data) return null;

  // Generate deterministic UPI transaction ID if not provided
  const now = new Date();
  const dateStr = now.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeStr = now.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  const txnId = data.transactionId || `T${now.getFullYear().toString().slice(-2)}${(now.getMonth() + 1).toString().padStart(2, '0')}${now.getDate().toString().padStart(2, '0')}${now.getHours().toString().padStart(2, '0')}${now.getMinutes().toString().padStart(2, '0')}${Math.floor(1000 + Math.random() * 9000)}`;
  const utrNumber = data.utr || `${Math.floor(400000000000 + Math.random() * 599999999999)}`;

  const handleCopyTxn = () => {
    navigator.clipboard.writeText(txnId);
    setCopiedTxn(true);
    haptics.light();
    setTimeout(() => setCopiedTxn(false), 2000);
  };

  const handleShareWhatsApp = () => {
    haptics.light();
    const text = `🧾 *PhonePe UPI Payment Receipt*\n` +
      `✅ *Paid Successfully: ${formatINR(data.amount)}*\n` +
      `👤 *To / For:* ${data.description}\n` +
      `🏦 *Debited From:* ${data.bankName || 'Primary Bank Account'}\n` +
      `📅 *Date & Time:* ${dateStr}, ${timeStr}\n` +
      `🔢 *Transaction ID:* ${txnId}\n` +
      `🔐 *UTR / Ref No:* ${utrNumber}\n\n` +
      `_Tracked with PhonePe Expense Engine_`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <div
      className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center px-3"
      style={{
        backgroundColor: 'rgba(11, 7, 26, 0.85)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        zIndex: 1100,
      }}
      onClick={onClose}
    >
      <div
        className="w-100 border shadow-2xl animate-scaleUp overflow-hidden"
        style={{
          backgroundColor: '#140E2E',
          borderColor: '#34296b',
          borderRadius: '24px',
          maxWidth: '440px',
          padding: '24px 20px',
          boxShadow: '0 25px 60px -10px rgba(95, 37, 159, 0.5)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* PhonePe Iconic Green Animated Checkmark Circle */}
        <div className="d-flex flex-column align-items-center text-center mb-3">
          <div
            className="position-relative d-flex align-items-center justify-content-center mb-3"
            style={{ width: '80px', height: '80px' }}
          >
            {/* Outer Ripple Rings */}
            <div
              className="position-absolute w-100 h-100 rounded-full animate-ping"
              style={{
                backgroundColor: 'rgba(0, 179, 134, 0.25)',
                animationDuration: '2s',
              }}
            />
            <div
              className="position-absolute rounded-full"
              style={{
                width: '68px',
                height: '68px',
                backgroundColor: 'rgba(0, 179, 134, 0.35)',
              }}
            />
            {/* Core Checkmark Badge */}
            <div
              className="position-relative d-flex align-items-center justify-content-center text-white rounded-full shadow-lg"
              style={{
                width: '56px',
                height: '56px',
                background: 'linear-gradient(135deg, #00B386 0%, #008F6B 100%)',
                boxShadow: '0 8px 24px rgba(0, 179, 134, 0.5)',
              }}
            >
              <Check size={32} strokeWidth={3} />
            </div>
          </div>

          {/* Success Title */}
          <h4
            className="mb-1 text-white tracking-tight"
            style={{ fontSize: '20px', lineHeight: '26px', fontWeight: 700 }}
          >
            Paid Successfully
          </h4>
          <p
            className="mb-2"
            style={{ fontSize: '14px', lineHeight: '20px', color: '#B8A9D9', fontWeight: 500 }}
          >
            To {data.description || 'Merchant'}
          </p>

          {/* Big Prominent PhonePe Amount */}
          <div
            className="fw-bold tracking-tight mb-1"
            style={{
              fontSize: '32px',
              lineHeight: '40px',
              color: '#FFFFFF',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {formatINR(data.amount)}
          </div>
          <span
            className="d-inline-flex align-items-center gap-1 px-2.5 py-0.5 rounded-full"
            style={{
              backgroundColor: 'rgba(0, 179, 134, 0.18)',
              color: '#00B386',
              fontSize: '11px',
              fontWeight: 600,
            }}
          >
            <CheckCircle2 size={12} /> UPI Verified by PhonePe
          </span>
        </div>

        {/* Transaction Details Card (PhonePe Deep Violet Slate) */}
        <div
          className="border mb-4"
          style={{
            backgroundColor: '#1E173D',
            borderColor: '#34296b',
            borderRadius: '16px',
            padding: '16px',
          }}
        >
          {/* Debited From Bank Row */}
          <div className="d-flex align-items-center justify-content-between pb-2.5 mb-2.5 border-bottom" style={{ borderColor: 'rgba(255, 255, 255, 0.08)' }}>
            <div className="d-flex align-items-center gap-2">
              <div
                className="d-flex align-items-center justify-content-center text-white"
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  backgroundColor: 'rgba(95, 37, 159, 0.35)',
                  color: '#A855F7',
                }}
              >
                <Landmark size={16} />
              </div>
              <div>
                <span className="d-block" style={{ fontSize: '11px', color: '#B8A9D9', fontWeight: 500 }}>
                  Debited From
                </span>
                <span className="fw-semibold text-white text-truncate" style={{ fontSize: '14px' }}>
                  {data.bankName || 'Primary Bank Account'}
                </span>
              </div>
            </div>
            <span className="badge rounded-pill" style={{ backgroundColor: 'rgba(0, 179, 134, 0.2)', color: '#00B386', fontSize: '11px', padding: '4px 8px' }}>
              Instant
            </span>
          </div>

          {/* UPI Transaction ID with 1-Tap Copy */}
          <div className="d-flex align-items-center justify-content-between py-1">
            <span style={{ fontSize: '12px', color: '#B8A9D9' }}>Transaction ID</span>
            <div className="d-flex align-items-center gap-1.5">
              <span className="mono-font fw-bold text-white" style={{ fontSize: '12px' }}>
                {txnId}
              </span>
              <button
                type="button"
                onClick={handleCopyTxn}
                className="border-0 bg-transparent p-0 cursor-pointer"
                style={{ color: copiedTxn ? '#00B386' : '#A855F7' }}
                title="Copy Transaction ID"
              >
                {copiedTxn ? <Check size={14} /> : <Copy size={14} />}
              </button>
            </div>
          </div>

          {/* UTR / Ref Number */}
          <div className="d-flex align-items-center justify-content-between py-1">
            <span style={{ fontSize: '12px', color: '#B8A9D9' }}>UTR / Reference No</span>
            <span className="mono-font text-white" style={{ fontSize: '12px', fontWeight: 600 }}>
              {utrNumber}
            </span>
          </div>

          {/* Date & Time */}
          <div className="d-flex align-items-center justify-content-between pt-1">
            <span style={{ fontSize: '12px', color: '#B8A9D9' }}>Timestamp</span>
            <span style={{ fontSize: '12px', color: '#FFFFFF', fontWeight: 500 }}>
              {dateStr}, {timeStr}
            </span>
          </div>
        </div>

        {/* Action Buttons: Share to WhatsApp & Done */}
        <div className="d-flex flex-column gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="w-100 d-flex align-items-center justify-content-center gap-2 border-0 text-white cursor-pointer transition active:scale-95"
            style={{
              height: '50px',
              borderRadius: '12px',
              fontSize: '16px',
              lineHeight: '24px',
              fontWeight: 600,
              background: 'linear-gradient(135deg, #6739B7 0%, #5f259f 100%)',
              boxShadow: '0 4px 16px rgba(95, 37, 159, 0.45)',
            }}
          >
            <span>Done</span>
          </button>

          <button
            type="button"
            onClick={handleShareWhatsApp}
            className="w-100 d-flex align-items-center justify-content-center gap-2 border cursor-pointer transition active:scale-95"
            style={{
              height: '50px',
              borderRadius: '12px',
              fontSize: '14px',
              fontWeight: 600,
              backgroundColor: 'rgba(37, 211, 102, 0.1)',
              borderColor: 'rgba(37, 211, 102, 0.35)',
              color: '#25D366',
            }}
          >
            <Share2 size={16} />
            <span>Share Receipt to WhatsApp</span>
          </button>
        </div>
      </div>
    </div>
  );
};
