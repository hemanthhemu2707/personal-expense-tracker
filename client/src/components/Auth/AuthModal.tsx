import React, { useState } from 'react';
import { User, formatINR } from '@expense-tracker/shared';
import { api } from '../../services/api';
import { X, Lock, Mail, DollarSign, ArrowRight, ShieldCheck, UserCheck } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onAuthSuccess: (user: User) => void;
  dismissible?: boolean;
}

export const AuthModal: React.FC<Props> = ({ isOpen, onClose, onAuthSuccess, dismissible = true }) => {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [monthlyIncome, setMonthlyIncome] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleBackdropClick = () => {
    if (dismissible) onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Please provide both email and password.');
      return;
    }

    setLoading(true);

    try {
      if (tab === 'login') {
        const res = await api.login(email.trim(), password);
        if (res.token) localStorage.setItem('token', res.token);
        onAuthSuccess(res.user);
        onClose();
      } else {
        const income = parseFloat(monthlyIncome) || 0;
        const res = await api.register(email.trim(), password, income);
        if (res.token) localStorage.setItem('token', res.token);
        onAuthSuccess(res.user);
        onClose();
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ios-modal-backdrop" onClick={handleBackdropClick}>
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
                background: 'linear-gradient(135deg, #0a84ff 0%, #0066cc 100%)'
              }}
            >
              <UserCheck size={20} />
            </div>
            <div>
              <h5 className="text-white fw-bold mb-0">
                {tab === 'login' ? 'Sign In to FinTracker' : 'Create New Account'}
              </h5>
              <span className="text-dim fs-8">Personal Expense & Debt Manager</span>
            </div>
          </div>
          {dismissible && (
            <button className="btn btn-sm btn-link text-dim p-0" onClick={onClose}>
              <X size={22} />
            </button>
          )}
        </div>

        {/* iOS Segmented Control */}
        <div className="ios-segmented-control mb-3">
          <button
            type="button"
            className={`ios-segment-btn ${tab === 'login' ? 'active' : ''}`}
            onClick={() => {
              setTab('login');
              setError(null);
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`ios-segment-btn ${tab === 'register' ? 'active' : ''}`}
            onClick={() => {
              setTab('register');
              setError(null);
            }}
          >
            New Account
          </button>
        </div>

        {error && (
          <div className="p-3 mb-3 rounded-4 bg-danger bg-opacity-20 border border-danger border-opacity-30 text-danger fs-8">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* Email */}
          <div className="mb-2">
            <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
              Email Address
            </label>
            <div className="ios-input-group d-flex align-items-center gap-2">
              <Mail size={16} className="text-dim" />
              <input
                type="email"
                className="ios-input"
                placeholder="you@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Password */}
          <div className="mb-3">
            <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
              Password
            </label>
            <div className="ios-input-group d-flex align-items-center gap-2">
              <Lock size={16} className="text-dim" />
              <input
                type="password"
                className="ios-input"
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Monthly Income (Only during Registration) */}
          {tab === 'register' && (
            <div className="mb-3">
              <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                Monthly Income / Inflow (₹)
              </label>
              <div className="ios-input-group d-flex align-items-center gap-2">
                <span className="mono-font fw-bold text-success">₹</span>
                <input
                  type="text"
                  inputMode="decimal"
                  pattern="[0-9]*\.?[0-9]*"
                  className="ios-input mono-font"
                  placeholder="e.g. 50000"
                  value={monthlyIncome}
                  onChange={e => {
                    const val = e.target.value;
                    if (val === '' || /^\d*\.?\d*$/.test(val)) {
                      setMonthlyIncome(val);
                    }
                  }}
                  required
                />
              </div>
              <span className="text-dim fs-8 mt-1 d-block">
                Used to automatically calibrate your daily & weekly safe variable budget targets.
              </span>
            </div>
          )}

          {/* Action Button */}
          <button
            type="submit"
            className="btn btn-primary w-100 py-3 fw-bold rounded-4 mb-2 d-flex align-items-center justify-content-center gap-2"
            style={{
              background: 'linear-gradient(135deg, #0a84ff 0%, #0066cc 100%)',
              border: 'none',
              boxShadow: '0 8px 22px rgba(10, 132, 255, 0.4)'
            }}
            disabled={loading}
          >
            {loading ? 'Please wait...' : tab === 'login' ? 'Sign In' : 'Create Account'}
            <ArrowRight size={18} />
          </button>
        </form>
      </div>
    </div>
  );
};
