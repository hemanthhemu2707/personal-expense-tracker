import React, { useState } from 'react';
import { Loan, formatINR } from '@expense-tracker/shared';
import { Sparkles, TrendingDown, Calendar, ShieldCheck, ChevronDown, ChevronUp, Zap } from 'lucide-react';
import { haptics } from '../../utils/haptics';

interface Props {
  loans: Loan[];
}

export const DebtPrepaymentSimulator: React.FC<Props> = ({ loans }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [extraPayment, setExtraPayment] = useState(1500);

  // Active borrowed amortized loans with outstanding balance
  const activeLoans = loans.filter(
    l => l.isActive && l.currentOutstanding > 0 && l.loanType !== 'Personal Lending (Given)'
  );

  const totalOutstanding = activeLoans.reduce((sum, l) => sum + Number(l.currentOutstanding || 0), 0);
  const totalBaseEmi = activeLoans.reduce((sum, l) => sum + Number(l.monthlyEMI || 0), 0);

  // Average weighted annual interest rate
  const weightedApr = totalOutstanding > 0
    ? activeLoans.reduce((sum, l) => sum + (Number(l.interestRateAnnual || 12) * Number(l.currentOutstanding)), 0) / totalOutstanding
    : 12;

  const monthlyRate = (weightedApr / 100) / 12;

  // Calculate payoff duration given a monthly payment
  const calculateMonths = (principal: number, monthlyRate: number, monthlyPayment: number): number => {
    if (principal <= 0 || monthlyPayment <= 0) return 0;
    if (monthlyPayment <= principal * monthlyRate) return 120; // Payment doesn't cover interest
    const num = Math.log(1 - (principal * monthlyRate) / monthlyPayment);
    const den = Math.log(1 + monthlyRate);
    const months = -num / den;
    return Math.min(240, Math.max(1, Math.ceil(months)));
  };

  const originalMonths = totalBaseEmi > 0 ? calculateMonths(totalOutstanding, monthlyRate, totalBaseEmi) : 36;
  const acceleratedMonths = (totalBaseEmi + extraPayment) > 0 ? calculateMonths(totalOutstanding, monthlyRate, totalBaseEmi + extraPayment) : originalMonths;

  const monthsSaved = Math.max(0, originalMonths - acceleratedMonths);
  const originalTotalInterest = Math.max(0, (originalMonths * totalBaseEmi) - totalOutstanding);
  const acceleratedTotalInterest = Math.max(0, (acceleratedMonths * (totalBaseEmi + extraPayment)) - totalOutstanding);
  const interestSaved = Math.max(0, originalTotalInterest - acceleratedTotalInterest);

  const getPayoffDateStr = (monthsFromNow: number) => {
    const d = new Date();
    d.setMonth(d.getMonth() + monthsFromNow);
    return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
  };

  const originalPayoffDate = getPayoffDateStr(originalMonths);
  const acceleratedPayoffDate = getPayoffDateStr(acceleratedMonths);

  if (activeLoans.length === 0 || totalOutstanding <= 0) return null;

  return (
    <div
      className="glass-card p-3 p-md-4 mb-4 rounded-4 position-relative overflow-hidden"
      style={{
        background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.10) 0%, var(--ios-surface-card, #140E2E) 100%)',
        border: '1px solid rgba(16, 185, 129, 0.3)'
      }}
    >
      <div className="d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-3">
        <div className="d-flex align-items-center gap-2.5">
          <div
            className="rounded-3 d-flex align-items-center justify-content-center text-white flex-shrink-0"
            style={{
              width: '40px',
              height: '40px',
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
            }}
          >
            <Sparkles size={20} />
          </div>
          <div>
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <h6 className="text-white fw-bold mb-0">Debt Snowball & Prepayment Simulator</h6>
              <span className="badge-soft badge-soft-success fs-8 fw-bold">
                ⚡ Save Up To {formatINR(interestSaved)}
              </span>
            </div>
            <span className="text-dim fs-8 d-block mt-0.5">
              Accelerate debt freedom and save interest with smart extra payments
            </span>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-sm btn-outline-success rounded-4 px-3 py-1.5 fs-8 fw-semibold d-flex align-items-center gap-1.5 text-nowrap align-self-end align-self-md-center"
          onClick={() => {
            setIsOpen(!isOpen);
            haptics.light();
          }}
        >
          <Zap size={13} />
          <span>{isOpen ? 'Hide Simulator' : 'Explore Simulator'}</span>
          {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {isOpen && (
        <div className="mt-3 pt-3 border-top border-white border-opacity-10 animate-fadeIn">
          {/* Slider Row */}
          <div className="mb-3">
            <div className="d-flex justify-content-between align-items-center mb-1">
              <span className="text-dim fs-8 fw-bold text-uppercase">
                Extra Monthly Prepayment: <strong className="text-emerald fs-7 mono-font">+{formatINR(extraPayment)} / month</strong>
              </span>
              <div className="d-flex gap-1">
                {[500, 1000, 2000, 5000].map(val => (
                  <button
                    key={val}
                    type="button"
                    className={`ios-chip py-0.5 px-2 fs-8 ${extraPayment === val ? 'active' : ''}`}
                    onClick={() => {
                      setExtraPayment(val);
                      haptics.light();
                    }}
                  >
                    +₹{val}
                  </button>
                ))}
              </div>
            </div>

            <input
              type="range"
              className="form-range"
              min="0"
              max="10000"
              step="500"
              value={extraPayment}
              onChange={e => {
                setExtraPayment(parseInt(e.target.value, 10));
                haptics.light();
              }}
              style={{ accentColor: '#10b981' }}
            />
          </div>

          {/* Results Grid */}
          <div className="row g-2.5">
            <div className="col-12 col-sm-4">
              <div className="p-2.5 rounded-3 bg-white bg-opacity-5 border border-white border-opacity-10 text-center">
                <span className="text-dim fs-8 d-block mb-1">Months Shaved Off</span>
                <div className="fs-4 fw-bold mono-font text-emerald">
                  {monthsSaved} Months
                </div>
                <span className="text-dim fs-8" style={{ fontSize: '11px' }}>
                  Debt-free in {acceleratedMonths} mos vs {originalMonths} mos
                </span>
              </div>
            </div>

            <div className="col-12 col-sm-4">
              <div className="p-2.5 rounded-3 bg-white bg-opacity-5 border border-white border-opacity-10 text-center">
                <span className="text-dim fs-8 d-block mb-1">Total Interest Saved</span>
                <div className="fs-4 fw-bold mono-font text-success">
                  {formatINR(interestSaved)}
                </div>
                <span className="text-dim fs-8" style={{ fontSize: '11px' }}>
                  Direct savings in your pocket
                </span>
              </div>
            </div>

            <div className="col-12 col-sm-4">
              <div className="p-2.5 rounded-3 bg-white bg-opacity-5 border border-white border-opacity-10 text-center">
                <span className="text-dim fs-8 d-block mb-1">Effective Monthly Commitment</span>
                <div className="fs-4 fw-bold mono-font text-white">
                  {formatINR(totalBaseEmi + extraPayment)}
                </div>
                <span className="text-dim fs-8" style={{ fontSize: '11px' }}>
                  Base EMI: {formatINR(totalBaseEmi)} + {formatINR(extraPayment)}
                </span>
              </div>
            </div>
          </div>

          {/* Debt Freedom Target Countdown Banner */}
          <div
            className="p-3 mt-3 rounded-3 d-flex flex-column flex-sm-row justify-content-between align-items-center gap-2"
            style={{
              background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.22) 0%, rgba(5, 150, 105, 0.25) 100%)',
              border: '1px solid rgba(52, 211, 153, 0.4)'
            }}
          >
            <div className="d-flex align-items-center gap-2">
              <Calendar size={18} className="text-emerald flex-shrink-0" />
              <div>
                <span className="text-dim fs-8 d-block text-uppercase fw-bold">Projected Debt-Free Milestone</span>
                <strong className="text-white fs-6">
                  {acceleratedPayoffDate}{' '}
                  {monthsSaved > 0 && (
                    <span className="badge-soft badge-soft-success py-0 px-1.5 fs-8 ms-1">
                      {monthsSaved} mos earlier!
                    </span>
                  )}
                </strong>
              </div>
            </div>
            <div className="text-sm-end text-dim fs-8">
              <span>Standard Pace: </span>
              <strong className="text-light">{originalPayoffDate}</strong>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
