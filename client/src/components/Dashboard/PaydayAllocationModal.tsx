import React, { useState } from 'react';
import { TargetMetrics, BankAccount, formatINR } from '@expense-tracker/shared';
import {
  X,
  Sparkles,
  Wallet,
  Landmark,
  PiggyBank,
  Check,
  ArrowRight,
  ShieldCheck,
  Building2
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { haptics } from '../../utils/haptics';
import { api } from '../../services/api';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  metrics: TargetMetrics;
  bankAccounts: BankAccount[];
  onSuccess: () => Promise<void>;
}

export const PaydayAllocationModal: React.FC<Props> = ({
  isOpen,
  onClose,
  metrics,
  bankAccounts,
  onSuccess
}) => {
  if (!isOpen) return null;

  const defaultSalary = metrics.monthlyIncome || 94210;
  const fixedEmis = metrics.fixedMonthlyCommitments || 26775;
  const defaultSavings = metrics.targetSavings || 20000;

  const [salaryAmount, setSalaryAmount] = useState(defaultSalary.toString());
  const [savingsAmount, setSavingsAmount] = useState(defaultSavings.toString());
  const primaryBank = bankAccounts.find(b => b.isPrimarySalary) || bankAccounts[0];
  const [selectedBankId, setSelectedBankId] = useState<number>(primaryBank?.id || 1);
  const [isExecuting, setIsExecuting] = useState(false);

  const numSalary = parseFloat(salaryAmount) || 0;
  const numSavings = parseFloat(savingsAmount) || 0;
  const numVariablePool = Math.max(0, numSalary - fixedEmis - numSavings);
  const daysInCycle = 30;
  const dailyAllowance = Math.round(numVariablePool / daysInCycle);

  const handleExecute = async () => {
    if (numSalary <= 0) return;
    setIsExecuting(true);
    haptics.medium();

    try {
      // 1. Credit Salary Inflow to Bank Account
      if (selectedBankId) {
        await api.creditBankAccount({
          bankAccountId: selectedBankId,
          amount: numSalary,
          sourceOrRecipient: 'Employer / Salary',
          category: 'Salary Inflow',
          notes: `Monthly Salary Credit - ${new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}`
        });
      }

      // 2. Update Budget Configuration
      await api.updateBudgetConfig({
        monthlyIncome: numSalary,
        targetSavings: numSavings,
        dailyBudgetMode: 'dynamic'
      });

      haptics.success();
      try {
        confetti({
          particleCount: 50,
          spread: 80,
          origin: { y: 0.5 }
        });
      } catch (e) {}

      await onSuccess();
      onClose();
    } catch (err: any) {
      alert('Failed to execute payday allocation: ' + err.message);
    } finally {
      setIsExecuting(false);
    }
  };

  return (
    <div className="ios-modal-backdrop" onClick={onClose}>
      <div
        className="ios-modal-sheet d-flex flex-column"
        onClick={e => e.stopPropagation()}
        style={{
          maxWidth: '480px',
          maxHeight: 'min(92vh, 620px)',
          padding: '16px 20px'
        }}
      >
        <div className="ios-grab-handle flex-shrink-0" />

        {/* Header */}
        <div className="d-flex justify-content-between align-items-center mb-3 flex-shrink-0">
          <div className="d-flex align-items-center gap-2">
            <div
              className="d-flex align-items-center justify-content-center text-white fw-bold rounded-3 shadow-sm"
              style={{
                width: '36px',
                height: '36px',
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
              }}
            >
              <Sparkles size={18} />
            </div>
            <div>
              <h6 className="text-white fw-bold mb-0 fs-6">Payday Auto-Allocation Wizard</h6>
              <span className="text-dim fs-8">1-Tap Salary Credit & Budget Locking</span>
            </div>
          </div>
          <button type="button" className="btn btn-sm btn-link text-dim p-1" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="overflow-y-auto pe-1 no-scrollbar flex-grow-1">
          {/* Step 1: Confirm Incoming Salary */}
          <div className="glass-card p-3 mb-2.5">
            <div className="d-flex justify-content-between align-items-center mb-1.5">
              <span className="text-dim fs-8 text-uppercase fw-bold">1. Monthly Salary Inflow</span>
              <span className="badge-soft badge-soft-success fs-8">Step 1</span>
            </div>
            <div className="d-flex align-items-center gap-2">
              <span className="mono-font fw-bold text-emerald fs-4">₹</span>
              <input
                type="text"
                inputMode="decimal"
                className="form-control form-control-sm form-control-custom mono-font fw-bold fs-4 py-1"
                value={salaryAmount}
                onChange={e => {
                  const v = e.target.value;
                  if (v === '' || /^\d*\.?\d*$/.test(v)) setSalaryAmount(v);
                }}
              />
            </div>
            <div className="d-flex align-items-center gap-1.5 mt-2 fs-8 text-dim">
              <Building2 size={13} className="text-info" />
              <span>Credit into: </span>
              <select
                className="form-select form-select-sm form-control-custom py-0.5 fs-8 w-auto"
                value={selectedBankId}
                onChange={e => setSelectedBankId(Number(e.target.value))}
              >
                {bankAccounts.map(acc => (
                  <option key={acc.id} value={acc.id}>
                    {acc.bankName} (Bal: {formatINR(acc.currentBalance)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Step 2: Auto-Allocated Deductions Breakdown */}
          <div className="glass-card p-3 mb-2.5">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="text-dim fs-8 text-uppercase fw-bold">2. Recommended 3-Way Allocation</span>
              <span className="badge-soft badge-soft-info fs-8">Rule 50/30/20</span>
            </div>

            <div className="d-flex flex-column gap-2">
              {/* Row 1: Fixed EMIs */}
              <div className="d-flex justify-content-between align-items-center p-2 rounded-2 bg-white bg-opacity-5 fs-8">
                <div className="d-flex align-items-center gap-2">
                  <Landmark size={14} className="text-danger flex-shrink-0" />
                  <div>
                    <span className="text-white fw-semibold d-block">Fixed Debt & EMI Deductions</span>
                    <span className="text-dim fs-9">Auto-debited on 5th/10th</span>
                  </div>
                </div>
                <span className="mono-font fw-bold text-danger fs-7">
                  {formatINR(fixedEmis)}
                </span>
              </div>

              {/* Row 2: Target Savings */}
              <div className="d-flex justify-content-between align-items-center p-2 rounded-2 bg-white bg-opacity-5 fs-8">
                <div className="d-flex align-items-center gap-2">
                  <PiggyBank size={14} className="text-info flex-shrink-0" />
                  <div>
                    <span className="text-white fw-semibold d-block">Target Savings Allocation</span>
                    <span className="text-dim fs-9">Untouchable wealth reserve</span>
                  </div>
                </div>
                <div className="d-flex align-items-center gap-1" style={{ maxWidth: '120px' }}>
                  <span className="mono-font fw-bold text-info fs-8">₹</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    className="form-control form-control-sm form-control-custom mono-font text-end py-0 fs-8"
                    value={savingsAmount}
                    onChange={e => {
                      const v = e.target.value;
                      if (v === '' || /^\d*\.?\d*$/.test(v)) setSavingsAmount(v);
                    }}
                  />
                </div>
              </div>

              {/* Row 3: Resulting Variable Pool */}
              <div
                className="d-flex justify-content-between align-items-center p-2.5 rounded-2 fs-8 shadow-sm"
                style={{
                  background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, rgba(5, 150, 105, 0.22) 100%)',
                  border: '1px solid rgba(16, 185, 129, 0.35)'
                }}
              >
                <div className="d-flex align-items-center gap-2">
                  <Wallet size={15} className="text-emerald flex-shrink-0" />
                  <div>
                    <span className="text-emerald fw-bold d-block">Discretionary Variable Pool</span>
                    <span className="text-dim fs-9">₹{numVariablePool} ÷ 30 days</span>
                  </div>
                </div>
                <div className="text-end">
                  <span className="mono-font fw-bold text-white fs-6 d-block">
                    {formatINR(numVariablePool)}
                  </span>
                  <span className="text-emerald fs-9 mono-font fw-semibold">
                    {formatINR(dailyAllowance)} / day
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Notice */}
          <div className="d-flex align-items-center gap-2 p-2 rounded-3 bg-white bg-opacity-5 fs-9 text-dim mb-2">
            <ShieldCheck size={14} className="text-emerald flex-shrink-0" />
            <span>Executing will credit the primary bank account, reset the cycle spend counter, and lock your new safe daily limit.</span>
          </div>
        </div>

        {/* Action Button */}
        <div className="pt-2 border-top border-white border-opacity-10 mt-auto flex-shrink-0">
          <button
            type="button"
            className="btn btn-success btn-lg w-100 py-2.5 fw-bold rounded-4 d-flex align-items-center justify-content-center gap-2 shadow-lg"
            style={{
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              border: 'none',
              boxShadow: '0 4px 16px rgba(16, 185, 129, 0.4)'
            }}
            onClick={handleExecute}
            disabled={isExecuting || numSalary <= 0}
          >
            {isExecuting ? (
              <span>Executing Allocation...</span>
            ) : (
              <>
                <Check size={18} />
                <span>Execute Payday Allocation ({formatINR(numSalary)})</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
