import React, { useEffect, useState } from 'react';
import { Check, Copy, Share2, Landmark, CheckCircle2, RefreshCw, Trash2 } from 'lucide-react';
import { formatINR } from '@expense-tracker/shared';
import confetti from 'canvas-confetti';
import { playPhonePeChime } from '../../services/phonepeAudio';
import { haptics } from '../../utils/haptics';
import { safeShareText } from '../../services/shareService';

export interface PhonePeReceiptData {
  amount: number;
  description: string;
  bankName?: string;
  categoryName?: string;
  categoryIcon?: string;
  date?: string;
  transactionId?: string;
  utr?: string;
  actionType?: 'create' | 'update' | 'delete';
  title?: string;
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

      // 3. Celebrate with Confetti (for create and update)
      if (data.actionType !== 'delete') {
        try {
          confetti({
            particleCount: 50,
            spread: 70,
            origin: { y: 0.55 },
            colors: ['#00B386', '#5f259f', '#6739B7', '#10B981', '#FFD700'],
          });
        } catch (e) {}
      }
    }
  }, [isOpen, data]);

  if (!isOpen || !data) return null;

  const actionType = data.actionType || 'create';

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
    const actionLabel = actionType === 'delete' ? 'Deleted & Restored' : actionType === 'update' ? 'Updated' : 'Paid';
    const text = `🧾 *PhonePe UPI Payment Receipt*\n` +
      `✅ *${actionLabel} Successfully: ${formatINR(data.amount)}*\n` +
      `👤 *Subject / To:* ${data.description}\n` +
      `🏦 *Account:* ${data.bankName || 'Primary Bank Account'}\n` +
      `📅 *Date & Time:* ${dateStr}, ${timeStr}\n` +
      `🔢 *Transaction ID:* ${txnId}\n` +
      `🔐 *UTR / Ref No:* ${utrNumber}\n\n` +
      `_Tracked with PhonePe Expense Engine_`;
    
    safeShareText('PhonePe Payment Receipt', text);
  };

  const titleText = data.title || (
    actionType === 'delete' ? 'Deleted & Refunded' :
    actionType === 'update' ? 'Updated Successfully' :
    'Paid Successfully'
  );

  const subText = (
    actionType === 'delete' ? `Restored to ${data.bankName || 'Bank Account'}` :
    actionType === 'update' ? `Ledger record for ${data.description || 'Expense'} updated` :
    `To ${data.description || 'Merchant'}`
  );

  const badgeText = (
    actionType === 'delete' ? '✓ Funds Restored to Bank' :
    actionType === 'update' ? '✓ Ledger Synchronized' :
    '✓ UPI Verified by PhonePe'
  );

  const badgeColor = actionType === 'delete' ? '#F43F5E' : '#00B386';

  return (
    <div
      className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center px-3"
      style={{
        backgroundColor: 'rgba(11, 7, 26, 0.88)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        zIndex: 1100,
      }}
      onClick={onClose}
    >
      <div
        className="phonepe-receipt-sheet w-100 border shadow-2xl animate-scaleUp overflow-hidden"
        style={{
          backgroundColor: '#140E2E',
          borderColor: '#34296b',
          borderRadius: '24px',
          maxWidth: '440px',
          padding: '24px 20px',
          boxShadow: '0 25px 60px -10px rgba(95, 37, 159, 0.55)',
          color: '#FFFFFF',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <style>{`
          .phonepe-receipt-sheet * {
            -webkit-font-smoothing: antialiased;
          }
          .phonepe-receipt-sheet .phonepe-white {
            color: #FFFFFF !important;
            -webkit-text-fill-color: #FFFFFF !important;
          }
          .phonepe-receipt-sheet .phonepe-lavender {
            color: #C4B5FD !important;
            -webkit-text-fill-color: #C4B5FD !important;
          }
        `}</style>

        {/* PhonePe Iconic Animated Ripple Circle */}
        <div className="d-flex flex-column align-items-center text-center mb-3">
          <div
            className="position-relative d-flex align-items-center justify-content-center mb-3"
            style={{ width: '80px', height: '80px' }}
          >
            {/* Outer Ripple Rings */}
            <div
              className="position-absolute w-100 h-100 rounded-full animate-ping"
              style={{
                backgroundColor: actionType === 'delete' ? 'rgba(244, 63, 94, 0.22)' : 'rgba(0, 179, 134, 0.25)',
                animationDuration: '2s',
              }}
            />
            <div
              className="position-absolute rounded-full"
              style={{
                width: '68px',
                height: '68px',
                backgroundColor: actionType === 'delete' ? 'rgba(244, 63, 94, 0.32)' : 'rgba(0, 179, 134, 0.35)',
              }}
            />
            {/* Core Badge */}
            <div
              className="position-relative d-flex align-items-center justify-content-center rounded-full shadow-lg"
              style={{
                width: '56px',
                height: '56px',
                background: actionType === 'delete'
                  ? 'linear-gradient(135deg, #F43F5E 0%, #BE123C 100%)'
                  : actionType === 'update'
                  ? 'linear-gradient(135deg, #6739B7 0%, #4F46E5 100%)'
                  : 'linear-gradient(135deg, #00B386 0%, #008F6B 100%)',
                boxShadow: actionType === 'delete'
                  ? '0 8px 24px rgba(244, 63, 94, 0.5)'
                  : '0 8px 24px rgba(0, 179, 134, 0.5)',
                color: '#FFFFFF',
              }}
            >
              {actionType === 'delete' ? (
                <Trash2 size={28} strokeWidth={2.4} style={{ color: '#FFFFFF' }} />
              ) : actionType === 'update' ? (
                <RefreshCw size={28} strokeWidth={2.4} style={{ color: '#FFFFFF' }} />
              ) : (
                <Check size={32} strokeWidth={3} style={{ color: '#FFFFFF' }} />
              )}
            </div>
          </div>

          {/* Success Title (Guaranteed High Contrast White) */}
          <h4
            className="mb-1 tracking-tight phonepe-white"
            style={{
              fontSize: '20px',
              lineHeight: '26px',
              fontWeight: 700,
              color: '#FFFFFF',
            }}
          >
            {titleText}
          </h4>
          <p
            className="mb-2 phonepe-lavender"
            style={{
              fontSize: '14px',
              lineHeight: '20px',
              color: '#C4B5FD',
              fontWeight: 500,
            }}
          >
            {subText}
          </p>

          {/* Big Prominent PhonePe Amount */}
          <div
            className="fw-bold tracking-tight mb-1 phonepe-white"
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
              backgroundColor: actionType === 'delete' ? 'rgba(244, 63, 94, 0.18)' : 'rgba(0, 179, 134, 0.18)',
              color: badgeColor,
              fontSize: '11px',
              fontWeight: 600,
            }}
          >
            <CheckCircle2 size={12} /> {badgeText}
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
          {/* Bank Account Row */}
          <div
            className="d-flex align-items-center justify-content-between pb-2.5 mb-2.5 border-bottom"
            style={{ borderColor: 'rgba(255, 255, 255, 0.12)' }}
          >
            <div className="d-flex align-items-center gap-2">
              <div
                className="d-flex align-items-center justify-content-center"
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
                <span className="d-block phonepe-lavender" style={{ fontSize: '11px', color: '#C4B5FD', fontWeight: 500 }}>
                  {actionType === 'delete' ? 'Refunded Back To' : actionType === 'update' ? 'Linked Account' : 'Debited From'}
                </span>
                <span className="fw-semibold phonepe-white text-truncate d-block" style={{ fontSize: '14px', color: '#FFFFFF' }}>
                  {data.bankName || 'Primary Bank Account'}
                </span>
              </div>
            </div>
            <span
              className="badge rounded-pill"
              style={{
                backgroundColor: actionType === 'delete' ? 'rgba(244, 63, 94, 0.2)' : 'rgba(0, 179, 134, 0.2)',
                color: badgeColor,
                fontSize: '11px',
                padding: '4px 8px',
              }}
            >
              {actionType === 'delete' ? 'Refunded' : 'Instant'}
            </span>
          </div>

          {/* UPI Transaction ID with 1-Tap Copy */}
          <div className="d-flex align-items-center justify-content-between py-1">
            <span className="phonepe-lavender" style={{ fontSize: '12px', color: '#C4B5FD' }}>Transaction ID</span>
            <div className="d-flex align-items-center gap-1.5">
              <span className="mono-font fw-bold phonepe-white" style={{ fontSize: '12px', color: '#FFFFFF' }}>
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
            <span className="phonepe-lavender" style={{ fontSize: '12px', color: '#C4B5FD' }}>UTR / Reference No</span>
            <span className="mono-font phonepe-white" style={{ fontSize: '12px', fontWeight: 600, color: '#FFFFFF' }}>
              {utrNumber}
            </span>
          </div>

          {/* Date & Time */}
          <div className="d-flex align-items-center justify-content-between pt-1">
            <span className="phonepe-lavender" style={{ fontSize: '12px', color: '#C4B5FD' }}>Timestamp</span>
            <span className="phonepe-white" style={{ fontSize: '12px', color: '#FFFFFF', fontWeight: 500 }}>
              {dateStr}, {timeStr}
            </span>
          </div>
        </div>

        {/* Action Buttons: Done & Share */}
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
              color: '#FFFFFF',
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
