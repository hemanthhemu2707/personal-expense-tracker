import React, { useState } from 'react';
import { Loan, BankAccount, formatINR, formatDateIndian } from '@expense-tracker/shared';
import { X, CheckCircle2, Calendar, Receipt, Sparkles, ShieldCheck, Building2 } from 'lucide-react';
import { api } from '../../services/api';
import confetti from 'canvas-confetti';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  loan: Loan | null;
  bankAccounts?: BankAccount[];
  onSuccess: () => void;
}

export const ReceivedAcknowledgementModal: React.FC<Props> = ({
  isOpen,
  onClose,
  loan,
  bankAccounts,
  onSuccess
}) => {
  const [amount, setAmount] = useState('');
  const [selectedBankId, setSelectedBankId] = useState<number>(() => bankAccounts?.[0]?.id || 1);
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receiptData, setReceiptData] = useState<any | null>(null);

  // Strictly dynamic accounts from database
  const accounts = bankAccounts || [];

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
        notes: notes.trim(),
        bankAccountId: selectedBankId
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
      <div
        className="ios-modal-sheet d-flex flex-column"
        onClick={e => e.stopPropagation()}
        style={{
          maxWidth: '540px',
          maxHeight: 'min(90vh, 740px)',
          height: 'auto',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        <div className="ios-grab-handle flex-shrink-0" />

        {/* Header */}
        <div className="d-flex justify-content-between align-items-center mb-2 flex-shrink-0">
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
              <h6 className="text-white fw-bold mb-0">Received Payment Acknowledgement</h6>
              <span className="text-dim fs-8">Confirm recovery for lent loan & generate receipt</span>
            </div>
          </div>
          <button className="btn btn-sm btn-link text-dim p-1" onClick={handleDone}>
            <X size={20} />
          </button>
        </div>

        {receiptData ? (
          /* DIGITAL ACKNOWLEDGEMENT RECEIPT CARD */
          <div className="overflow-y-auto pe-1 flex-grow-1 d-flex flex-column text-center py-2">
            <div className="ios-section-card p-4 mb-3 border-emerald border-opacity-50 position-relative">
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
                  <span className="text-dim fs-8 d-block">Credited Account:</span>
                  <span className="fw-bold text-emerald fs-7">{receiptData.depositedBankName || 'Cash'}</span>
                </div>
                {receiptData.newBankBalance !== undefined && (
                  <div className="col-6">
                    <span className="text-dim fs-8 d-block">Updated Bank Balance:</span>
                    <span className="mono-font fw-bold text-white fs-7">{formatINR(receiptData.newBankBalance)}</span>
                  </div>
                )}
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

            <div className="mt-auto pt-2 pb-safe">
              <button
                type="button"
                className="btn btn-success w-100 py-2.5 fw-bold rounded-4"
                onClick={handleDone}
              >
                Done & Close Receipt
              </button>
            </div>
          </div>
        ) : (
          /* FORM TO LOG RECEIVED REPAYMENT */
          <form onSubmit={handleSubmit} className="d-flex flex-column flex-grow-1 overflow-hidden" style={{ minHeight: 0 }}>
            <div className="overflow-y-auto pe-1 flex-grow-1 d-flex flex-column gap-2" style={{ minHeight: 0, paddingBottom: '16px' }}>
              {/* Lending Summary Card */}
              <div className="ios-section-card">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <div>
                    <h6 className="fw-bold text-white mb-0 fs-7">{loan.loanName}</h6>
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
              <div className="ios-section-card text-center">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-0">
                    Amount Received (₹) *
                  </label>
                  <button
                    type="button"
                    className="btn btn-sm btn-link text-emerald p-0 text-decoration-none fs-8 fw-bold"
                    onClick={() => setAmount(loan.currentOutstanding.toString())}
                  >
                    Fill Full (₹{loan.currentOutstanding})
                  </button>
                </div>

                <div className="d-flex align-items-center justify-content-center py-2">
                  <span
                    className="mono-font fw-bold text-emerald"
                    style={{ fontSize: '2.2rem', marginRight: '6px', lineHeight: 1 }}
                  >
                    ₹
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    pattern="[0-9]*\.?[0-9]*"
                    autoComplete="off"
                    className="mono-font fw-bold text-white bg-transparent border-0 p-0 text-start"
                    style={{
                      fontSize: '2.4rem',
                      outline: 'none',
                      letterSpacing: '-0.02em',
                      width: amount ? `${Math.max(2, amount.length + 0.3)}ch` : '3ch',
                      maxWidth: '240px',
                      lineHeight: 1,
                      caretColor: '#30d158'
                    }}
                    placeholder="0"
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

              {/* Destination Account Selection */}
              <div className="ios-section-card">
                <label className="text-dim fs-8 fw-bold text-uppercase mb-1.5 d-flex align-items-center gap-1">
                  <Building2 size={13} className="text-emerald" />
                  <span>Credit Received Money To:</span>
                </label>

                <div className="d-flex flex-column gap-1.5">
                  {accounts.map(acc => {
                    const isSelected = selectedBankId === acc.id;
                    return (
                      <div
                        key={acc.id}
                        className="p-2 rounded-3 d-flex align-items-center justify-content-between"
                        style={{
                          background: isSelected ? 'rgba(48, 209, 88, 0.14)' : 'rgba(255, 255, 255, 0.04)',
                          border: isSelected ? '1.5px solid var(--ios-green)' : '1px solid rgba(255, 255, 255, 0.08)',
                          cursor: 'pointer'
                        }}
                        onClick={() => setSelectedBankId(acc.id)}
                      >
                        <div className="d-flex align-items-center gap-2">
                          <input
                            type="radio"
                            className="form-check-input mt-0"
                            checked={isSelected}
                            onChange={() => setSelectedBankId(acc.id)}
                          />
                          <div>
                            <div className="d-flex align-items-center gap-1">
                              <span className="text-white fw-bold fs-7">{acc.bankName}</span>
                              {acc.isPrimarySalary && (
                                <span className="badge-soft badge-soft-success py-0 px-1.5" style={{ fontSize: '9px' }}>
                                  Salary A/c
                                </span>
                              )}
                            </div>
                            <span className="text-dim fs-8">{acc.accountType} ({acc.accountNumberMasked || '••••'})</span>
                          </div>
                        </div>
                        <div className="text-end">
                          <span className="text-emerald mono-font fw-bold fs-7">{formatINR(acc.currentBalance)}</span>
                        </div>
                      </div>
                    );
                  })}

                  {/* Option for Cash in Hand */}
                  <div
                    className="p-2 rounded-3 d-flex align-items-center justify-content-between"
                    style={{
                      background: selectedBankId === 0 ? 'rgba(48, 209, 88, 0.14)' : 'rgba(255, 255, 255, 0.04)',
                      border: selectedBankId === 0 ? '1.5px solid var(--ios-green)' : '1px solid rgba(255, 255, 255, 0.08)',
                      cursor: 'pointer'
                    }}
                    onClick={() => setSelectedBankId(0)}
                  >
                    <div className="d-flex align-items-center gap-2">
                      <input
                        type="radio"
                        className="form-check-input mt-0"
                        checked={selectedBankId === 0}
                        onChange={() => setSelectedBankId(0)}
                      />
                      <div>
                        <span className="text-white fw-bold fs-7">Cash in Hand</span>
                        <span className="text-dim fs-8 d-block">Physical cash (do not deposit to bank)</span>
                      </div>
                    </div>
                    <span className="badge-soft badge-soft-info fs-8">Cash</span>
                  </div>
                </div>

                <span className="text-emerald fs-9 mt-1.5 d-block fw-semibold">
                  ⚡ Account balance automatically increments upon confirmation.
                </span>
              </div>

              {/* Date Received */}
              <div className="ios-section-card">
                <label
                  htmlFor="received-date-input"
                  className="text-dim fs-8 fw-bold text-uppercase d-flex align-items-center gap-1 mb-1"
                >
                  <Calendar size={13} className="text-emerald" />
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
              <div className="ios-section-card">
                <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                  Notes / Reference (Optional)
                </label>
                <input
                  type="text"
                  className="ios-input fs-7"
                  placeholder="e.g. Paid via Google Pay / PhonePe / Cash"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                />
              </div>
            </div>

            {/* Sticky Submit Button */}
            <div className="pt-2 border-top border-white border-opacity-10 mt-auto flex-shrink-0 pb-safe">
              <button
                type="submit"
                className="btn btn-success w-100 py-2.5 fw-bold rounded-4 d-flex align-items-center justify-content-center gap-2"
                style={{
                  background: 'linear-gradient(135deg, #30d158 0%, #249d42 100%)',
                  border: 'none',
                  boxShadow: '0 6px 20px rgba(48, 209, 88, 0.4)'
                }}
                disabled={isSubmitting || !parseFloat(amount)}
              >
                <CheckCircle2 size={18} className="flex-shrink-0" />
                <span className="text-nowrap">
                  {isSubmitting
                    ? 'Recording...'
                    : `Confirm & Credit ${parseFloat(amount) > 0 ? formatINR(parseFloat(amount)) : ''}`}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
