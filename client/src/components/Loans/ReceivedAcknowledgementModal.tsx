import React, { useState } from 'react';
import { Loan, formatINR, formatDateIndian } from '@expense-tracker/shared';
import { X, CheckCircle2, Calendar, Receipt, Sparkles, ShieldCheck } from 'lucide-react';
import { api } from '../../services/api';
import confetti from 'canvas-confetti';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  loan: Loan | null;
  onSuccess: () => void;
}

export const ReceivedAcknowledgementModal: React.FC<Props> = ({
  isOpen,
  onClose,
  loan,
  onSuccess
}) => {
  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receiptData, setReceiptData] = useState<any | null>(null);

  if (!isOpen || !loan) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) return;

    setIsSubmitting(true);
    try {
      const res = await api.acknowledgeReceivedPayment(loan.id, {
        amount: numAmount,
        paymentDate,
        notes: notes.trim()
      });

      setReceiptData(res);
      onSuccess();
      try {
        confetti({
          particleCount: 45,
          spread: 80,
          origin: { y: 0.6 }
        });
      } catch (err) {}
    } catch (err: any) {
      alert(err.message || 'Failed to acknowledge payment');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDone = () => {
    setReceiptData(null);
    setAmount('');
    setNotes('');
    onClose();
  };

  return (
    <div className="ios-modal-backdrop" onClick={onClose}>
      <div className="ios-modal-sheet" onClick={e => e.stopPropagation()}>
        <div className="ios-grab-handle" />

        {/* Header */}
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div className="d-flex align-items-center gap-2">
            <div
              className="d-flex align-items-center justify-content-center text-white fw-bold rounded-4 shadow-sm"
              style={{
                width: '38px',
                height: '38px',
                background: 'linear-gradient(135deg, #30d158 0%, #249d42 100%)'
              }}
            >
              <CheckCircle2 size={20} />
            </div>
            <div>
              <h5 className="text-white fw-bold mb-0">Received Payment Acknowledgement</h5>
              <span className="text-dim fs-8">Confirm recovery for lent loan & generate receipt</span>
            </div>
          </div>
          <button className="btn btn-sm btn-link text-dim p-0" onClick={handleDone}>
            <X size={22} />
          </button>
        </div>

        {receiptData ? (
          /* DIGITAL ACKNOWLEDGEMENT RECEIPT CARD */
          <div className="text-center py-2">
            <div className="glass-card p-4 mb-3 border-emerald border-opacity-50 position-relative">
              <div
                className="position-absolute top-0 end-0 m-3 badge-soft badge-soft-success d-flex align-items-center gap-1 fs-8"
              >
                <ShieldCheck size={14} /> Official Receipt
              </div>

              <div className="my-2">
                <span className="fs-8 text-dim text-uppercase fw-bold d-block">
                  Acknowledgement Number
                </span>
                <span className="mono-font fw-bold text-emerald fs-5">
                  {receiptData.receiptNumber}
                </span>
              </div>

              <div className="my-3">
                <span className="fs-8 text-dim text-uppercase fw-bold d-block">
                  Amount Received & Verified
                </span>
                <span className="mono-font fw-bold text-white" style={{ fontSize: '2.4rem' }}>
                  {formatINR(receiptData.amountReceived)}
                </span>
              </div>

              <div className="row g-2 text-start p-2 rounded-3 bg-white bg-opacity-5 border border-white border-opacity-10 mb-2">
                <div className="col-6">
                  <span className="text-dim fs-8 d-block">Borrower / Person:</span>
                  <span className="fw-bold text-white fs-7">{loan.borrowerName || loan.loanName}</span>
                </div>
                <div className="col-6">
                  <span className="text-dim fs-8 d-block">Date Received:</span>
                  <span className="mono-font text-white fs-7">{formatDateIndian(paymentDate)}</span>
                </div>
                <div className="col-6">
                  <span className="text-dim fs-8 d-block">Previous Pending:</span>
                  <span className="mono-font text-dim fs-7">{formatINR(loan.currentOutstanding)}</span>
                </div>
                <div className="col-6">
                  <span className="text-dim fs-8 d-block">Remaining Pending:</span>
                  <span className="mono-font fw-bold text-warning fs-7">
                    {formatINR(receiptData.newOutstanding)}
                  </span>
                </div>
              </div>

              {receiptData.newOutstanding <= 0 && (
                <div className="p-2 rounded-3 bg-success bg-opacity-20 border border-success border-opacity-30 text-success fw-bold fs-8 mt-2">
                  🎉 Loan is now fully recovered and settled!
                </div>
              )}
            </div>

            <button
              type="button"
              className="btn btn-success w-100 py-3 fw-bold rounded-4"
              onClick={handleDone}
            >
              Done & Close Receipt
            </button>
          </div>
        ) : (
          /* FORM TO LOG RECEIVED REPAYMENT */
          <form onSubmit={handleSubmit}>
            {/* Lending Summary Card */}
            <div className="glass-card p-3 mb-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <div>
                  <h6 className="fw-bold text-white mb-0">{loan.loanName}</h6>
                  <span className="text-dim fs-8">Borrower: {loan.borrowerName || 'Personal'}</span>
                </div>
                <div className="text-end">
                  <span className="text-dim fs-8 d-block">Total Pending:</span>
                  <span className="mono-font fw-bold text-warning fs-6">
                    {formatINR(loan.currentOutstanding)}
                  </span>
                </div>
              </div>
              {loan.dueDate && (
                <div className="mt-2 pt-2 border-top border-white border-opacity-10 d-flex justify-content-between align-items-center">
                  <span className="text-dim fs-8">Promised Due Date:</span>
                  <span className="badge-soft badge-soft-info fs-8 fw-bold">
                    📅 {formatDateIndian(loan.dueDate)}
                  </span>
                </div>
              )}
            </div>

            {/* Amount Received Input */}
            <div className="glass-card p-3 mb-3 text-center">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <label className="text-dim fs-8 fw-bold text-uppercase mb-0">
                  Amount Received (₹)
                </label>
                <button
                  type="button"
                  className="btn btn-sm btn-link text-emerald p-0 text-decoration-none fs-8 fw-bold"
                  onClick={() => setAmount(loan.currentOutstanding.toString())}
                >
                  Fill Full Outstanding
                </button>
              </div>

              <div className="position-relative d-inline-block w-100">
                <span
                  className="position-absolute fs-1 fw-bold text-emerald mono-font"
                  style={{ left: '16px', top: '10px' }}
                >
                  ₹
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  pattern="[0-9]*\.?[0-9]*"
                  className="form-control form-control-lg mono-font text-center fw-bold text-white"
                  style={{
                    fontSize: '2.5rem',
                    paddingLeft: '45px',
                    paddingRight: '45px',
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    boxShadow: 'none',
                    letterSpacing: '-0.03em'
                  }}
                  placeholder="0.00"
                  value={amount}
                  onChange={e => {
                    const val = e.target.value;
                    if (val === '' || /^\d*\.?\d*$/.test(val)) setAmount(val);
                  }}
                  autoFocus
                  required
                />
              </div>
            </div>

            {/* Date Received */}
            <div className="glass-card p-3 mb-3">
              <label
                htmlFor="received-date-input"
                className="text-dim fs-8 fw-bold text-uppercase d-flex align-items-center gap-1 mb-2"
              >
                <Calendar size={14} className="text-emerald" />
                <span>Date Received</span>
              </label>
              <input
                id="received-date-input"
                type="date"
                className="ios-date-picker"
                value={paymentDate}
                onChange={e => setPaymentDate(e.target.value)}
                max={new Date().toISOString().split('T')[0]}
                required
              />
            </div>

            {/* Optional Notes / Payment Reference */}
            <div className="glass-card p-3 mb-3">
              <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                Notes / Reference (Optional)
              </label>
              <input
                type="text"
                className="ios-input fs-7"
                placeholder="e.g. Paid via Google Pay / UPI"
                value={notes}
                onChange={e => setNotes(e.target.value)}
              />
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              className="btn btn-success w-100 py-3 fw-bold rounded-4 mb-2 d-flex align-items-center justify-content-center gap-2"
              style={{
                background: 'linear-gradient(135deg, #30d158 0%, #249d42 100%)',
                border: 'none',
                boxShadow: '0 6px 20px rgba(48, 209, 88, 0.4)'
              }}
              disabled={isSubmitting}
            >
              <CheckCircle2 size={18} />
              {isSubmitting ? 'Recording Acknowledgement...' : 'Confirm & Acknowledge Payment'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
