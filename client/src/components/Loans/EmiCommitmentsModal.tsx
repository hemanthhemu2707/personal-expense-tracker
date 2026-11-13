import React, { useState } from 'react';
import { Loan, formatINR } from '@expense-tracker/shared';
import { X, Calendar, Check, Landmark, CreditCard, ToggleLeft, ToggleRight, Sparkles } from 'lucide-react';
import { api } from '../../services/api';
import confetti from 'canvas-confetti';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  loans: Loan[];
  onRefresh: () => void;
}

const getOrdinalSuffix = (day: number) => {
  if (day >= 11 && day <= 13) return `${day}th`;
  switch (day % 10) {
    case 1: return `${day}st`;
    case 2: return `${day}nd`;
    case 3: return `${day}rd`;
    default: return `${day}th`;
  }
};

export const EmiCommitmentsModal: React.FC<Props> = ({
  isOpen,
  onClose,
  loans,
  onRefresh
}) => {
  // Filter loans that are borrowed debts (not money lent)
  const borrowedLoans = loans.filter(l => l.direction !== 'LENT');

  const [savingLoanId, setSavingLoanId] = useState<number | null>(null);
  const [editingLoanId, setEditingLoanId] = useState<number | null>(null);
  const [tempEmi, setTempEmi] = useState<string>('');
  const [tempDay, setTempDay] = useState<number>(5);

  if (!isOpen) return null;

  const totalActiveEmi = borrowedLoans
    .filter(l => l.isEmiActive !== false)
    .reduce((sum, l) => sum + Number(l.monthlyEMI || 0), 0);

  const handleToggleActive = async (loan: Loan) => {
    setSavingLoanId(loan.id);
    const nextState = loan.isEmiActive === false ? true : false;
    try {
      await api.updateEmiCommitment(loan.id, {
        loanId: loan.id,
        monthlyEMI: loan.monthlyEMI,
        emiDayOfMonth: loan.emiDayOfMonth || 5,
        isEmiActive: nextState
      });
      await onRefresh();
    } catch (e: any) {
      alert(e.message || 'Failed to update EMI status');
    } finally {
      setSavingLoanId(null);
    }
  };

  const handleStartEdit = (loan: Loan) => {
    setEditingLoanId(loan.id);
    setTempEmi(loan.monthlyEMI.toString());
    setTempDay(loan.emiDayOfMonth || 5);
  };

  const handleSaveEdit = async (loanId: number) => {
    setSavingLoanId(loanId);
    try {
      await api.updateEmiCommitment(loanId, {
        loanId,
        monthlyEMI: parseFloat(tempEmi) || 0,
        emiDayOfMonth: tempDay,
        isEmiActive: true
      });
      setEditingLoanId(null);
      await onRefresh();
      try {
        confetti({ particleCount: 20, spread: 50, origin: { y: 0.6 } });
      } catch (e) {}
    } catch (e: any) {
      alert(e.message || 'Failed to update EMI commitment');
    } finally {
      setSavingLoanId(null);
    }
  };

  return (
    <div className="ios-modal-backdrop" onClick={onClose}>
      <div
        className="ios-modal-sheet d-flex flex-column"
        style={{ maxWidth: '540px', maxHeight: 'min(90vh, 740px)', height: 'auto', display: 'flex', flexDirection: 'column' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="ios-grab-handle flex-shrink-0" />

        {/* Header */}
        <div className="d-flex justify-content-between align-items-center mb-3 flex-shrink-0">
          <div className="d-flex align-items-center gap-2">
            <div
              className="d-flex align-items-center justify-content-center text-white fw-bold rounded-4 shadow-sm"
              style={{
                width: '38px',
                height: '38px',
                background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)'
              }}
            >
              <CreditCard size={20} />
            </div>
            <div>
              <h5 className="text-white fw-bold mb-0">EMI Commitments Config</h5>
              <span className="text-dim fs-8">Configure recurring EMIs & auto-debit dates</span>
            </div>
          </div>
          <button className="btn btn-sm btn-link text-dim p-0" onClick={onClose}>
            <X size={22} />
          </button>
        </div>

        {/* Total Commitments Summary Pill */}
        <div className="glass-card p-3 mb-3 d-flex justify-content-between align-items-center">
          <div>
            <span className="text-dim fs-8 fw-bold text-uppercase d-block">
              Total Active Monthly Commitments
            </span>
            <div className="mono-font fw-bold text-warning fs-4">
              {formatINR(totalActiveEmi)}
            </div>
          </div>
          <span className="badge-soft badge-soft-warning px-3 py-1 fs-8 fw-bold">
            {borrowedLoans.filter(l => l.isEmiActive !== false).length} Active EMIs
          </span>
        </div>

        {/* Loan Commitments List */}
        <div className="d-flex flex-column gap-2 mb-2 overflow-y-auto pe-1 flex-grow-1" style={{ minHeight: 0, paddingBottom: '16px' }}>
          {borrowedLoans.map(loan => {
            const isEditing = editingLoanId === loan.id;
            const isSaving = savingLoanId === loan.id;
            const isActive = loan.isEmiActive !== false;

            return (
              <div
                key={loan.id}
                className="glass-card p-3"
                style={{
                  opacity: isActive ? 1 : 0.6,
                  transition: 'opacity 0.2s ease',
                  borderLeft: isActive ? '4px solid #f59e0b' : '4px solid #64748b'
                }}
              >
                <div className="d-flex justify-content-between align-items-start mb-2">
                  <div>
                    <h6 className="fw-bold text-white mb-0">{loan.loanName}</h6>
                    <span className="text-dim fs-8">{loan.loanType}</span>
                  </div>

                  {/* Toggle Active Switch */}
                  <button
                    type="button"
                    className="btn btn-sm btn-link p-0 text-decoration-none"
                    onClick={() => handleToggleActive(loan)}
                    disabled={isSaving}
                    title={isActive ? 'Deactivate EMI commitment' : 'Activate EMI commitment'}
                  >
                    {isActive ? (
                      <span className="badge-soft badge-soft-success d-flex align-items-center gap-1 fs-8">
                        Active in Budget <Check size={12} />
                      </span>
                    ) : (
                      <span className="badge-soft badge-soft-danger fs-8">
                        Paused / Excluded
                      </span>
                    )}
                  </button>
                </div>

                {isEditing ? (
                  <div className="p-2 rounded-3 bg-white bg-opacity-5 border border-white border-opacity-10 mt-2">
                    <div className="row g-2 mb-2">
                      <div className="col-7">
                        <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                          Monthly EMI (₹)
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          pattern="[0-9]*\.?[0-9]*"
                          className="ios-input mono-font fs-6 fw-bold"
                          value={tempEmi}
                          onChange={e => {
                            const val = e.target.value;
                            if (val === '' || /^\d*\.?\d*$/.test(val)) setTempEmi(val);
                          }}
                        />
                      </div>
                      <div className="col-5">
                        <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                          Due Day (1-28)
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="28"
                          className="ios-input mono-font fs-6"
                          value={tempDay}
                          onChange={e => setTempDay(parseInt(e.target.value, 10))}
                        />
                      </div>
                    </div>
                    <div className="d-flex gap-2">
                      <button
                        className="btn btn-sm btn-success flex-grow-1 fw-bold rounded-3"
                        onClick={() => handleSaveEdit(loan.id)}
                        disabled={isSaving}
                      >
                        {isSaving ? 'Saving...' : 'Save'}
                      </button>
                      <button
                        className="btn btn-sm btn-outline-secondary rounded-3"
                        onClick={() => setEditingLoanId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="d-flex justify-content-between align-items-center mt-2 pt-2 border-top border-white border-opacity-10">
                    <div>
                      <span className="text-dim fs-8 d-block">Monthly EMI:</span>
                      <span className="mono-font fw-bold fs-6 text-white">
                        {formatINR(loan.monthlyEMI)}
                      </span>
                    </div>

                    <div className="text-end">
                      <span className="text-dim fs-8 d-block">Debit Date:</span>
                      <span className="badge-soft badge-soft-info fs-8 fw-bold">
                        📅 {getOrdinalSuffix(loan.emiDayOfMonth || 5)} of month
                      </span>
                    </div>

                    <button
                      className="btn btn-sm btn-outline-secondary rounded-4 px-3 py-1 fs-8"
                      onClick={() => handleStartEdit(loan)}
                    >
                      Configure
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <button
          className="btn btn-outline-light w-100 py-3 fw-bold rounded-4"
          onClick={onClose}
        >
          Done
        </button>
      </div>
    </div>
  );
};
