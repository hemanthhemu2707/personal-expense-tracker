import React, { useState, useEffect, useCallback } from 'react';
import { Lock, Delete, KeyRound, CheckCircle2, AlertCircle, LogOut } from 'lucide-react';
import { haptics } from '../../utils/haptics';

interface Props {
  onUnlock: () => void;
  onLogout?: () => void;
}

export const AppLockModal: React.FC<Props> = ({ onUnlock, onLogout }) => {
  const [pin, setPin] = useState('');
  const [errorShake, setErrorShake] = useState(false);
  const [storedPin, setStoredPin] = useState<string | null>(null);
  const [isSettingNewPin, setIsSettingNewPin] = useState(false);
  const [confirmPin, setConfirmPin] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusType, setStatusType] = useState<'info' | 'error' | 'success'>('info');

  useEffect(() => {
    // Purge any legacy Face ID / WebAuthn biometric keys permanently
    try {
      localStorage.removeItem('finTracker_biometric_enabled');
      localStorage.removeItem('finTracker_biometric_cred_id');
    } catch {}

    const saved = localStorage.getItem('finTracker_app_lock_pin');
    if (saved && saved.length === 4) {
      setStoredPin(saved);
      setIsSettingNewPin(false);
    } else {
      // First time setting PIN
      setIsSettingNewPin(true);
    }
  }, []);

  const triggerError = (msg: string) => {
    haptics.warning();
    setStatusMessage(msg);
    setStatusType('error');
    setErrorShake(true);
    setPin('');
    setTimeout(() => setErrorShake(false), 600);
  };

  const handleKeyPress = useCallback((num: string) => {
    if (pin.length < 4) {
      haptics.light();
      const nextPin = pin + num;
      setPin(nextPin);

      if (nextPin.length === 4) {
        if (isSettingNewPin) {
          if (!confirmPin) {
            // First 4 digits entered, prompt to confirm
            setTimeout(() => {
              setConfirmPin(nextPin);
              setPin('');
              setStatusMessage('Re-enter your 4-digit PIN to confirm');
              setStatusType('info');
              haptics.medium();
            }, 180);
          } else {
            // Confirming 4 digits
            if (nextPin === confirmPin) {
              localStorage.setItem('finTracker_app_lock_pin', nextPin);
              localStorage.setItem('finTracker_app_lock_enabled', 'true');
              sessionStorage.setItem('finTracker_is_unlocked', 'true');
              setStatusMessage('PIN Set Successfully!');
              setStatusType('success');
              haptics.success();
              setTimeout(() => {
                onUnlock();
              }, 250);
            } else {
              triggerError('PINs do not match. Please try again.');
              setConfirmPin('');
            }
          }
        } else {
          // Unlocking with existing PIN
          if (nextPin === storedPin) {
            haptics.success();
            setStatusMessage('PIN Verified!');
            setStatusType('success');
            sessionStorage.setItem('finTracker_is_unlocked', 'true');
            setTimeout(() => {
              onUnlock();
            }, 200);
          } else {
            triggerError('Incorrect PIN. Please try again.');
          }
        }
      }
    }
  }, [pin, isSettingNewPin, confirmPin, storedPin, onUnlock]);

  const handleDelete = useCallback(() => {
    if (pin.length > 0) {
      haptics.light();
      setPin(prev => prev.slice(0, -1));
    }
  }, [pin]);

  const handleClear = useCallback(() => {
    haptics.light();
    setPin('');
  }, []);

  // Keyboard navigation support for desktop users
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        handleKeyPress(e.key);
      } else if (e.key === 'Backspace') {
        handleDelete();
      } else if (e.key === 'Escape') {
        handleClear();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyPress, handleDelete, handleClear]);

  return (
    <div
      className="position-fixed top-0 start-0 w-100 h-100 d-flex flex-column align-items-center justify-content-center p-3"
      style={{
        zIndex: 99999,
        background: 'radial-gradient(circle at center, #0F172A 0%, #060911 100%)',
        backdropFilter: 'blur(24px)',
        WebkitBackdropFilter: 'blur(24px)',
      }}
    >
      <div className="d-flex flex-column align-items-center text-center" style={{ maxWidth: '340px', width: '100%' }}>
        {/* Security Shield Icon Badge */}
        <div
          className="rounded-circle d-flex align-items-center justify-content-center mb-3 text-white shadow-lg"
          style={{
            width: '64px',
            height: '64px',
            background: 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)',
            boxShadow: '0 10px 28px rgba(124, 58, 237, 0.45)',
          }}
        >
          <Lock size={30} />
        </div>

        <h5 className="text-white fw-bold mb-1 tracking-tight">Track Expense Security</h5>
        <span className="text-dim fs-8 mb-3">
          {isSettingNewPin
            ? (confirmPin ? 'Confirm your 4-digit PIN' : 'Create a 4-digit security PIN')
            : 'Enter your 4-digit PIN to unlock'}
        </span>

        {/* Status Feedback Banner */}
        {statusMessage && (
          <div
            className="px-3 py-1.5 rounded-pill fs-9 fw-semibold mb-3 d-flex align-items-center gap-1.5 animate-fadeIn"
            style={{
              backgroundColor: statusType === 'error' ? 'rgba(244, 63, 94, 0.15)' : (statusType === 'success' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(124, 58, 237, 0.15)'),
              color: statusType === 'error' ? '#F43F5E' : (statusType === 'success' ? '#10B981' : '#A78BFA'),
              border: `1px solid ${statusType === 'error' ? 'rgba(244, 63, 94, 0.3)' : (statusType === 'success' ? 'rgba(16, 185, 129, 0.3)' : 'rgba(124, 58, 237, 0.3)')}`,
            }}
          >
            {statusType === 'error' ? <AlertCircle size={13} /> : (statusType === 'success' ? <CheckCircle2 size={13} /> : <KeyRound size={13} />)}
            <span>{statusMessage}</span>
          </div>
        )}

        {/* 4-Dot PIN Indicator */}
        <div className={`d-flex justify-content-center gap-3.5 mb-4 ${errorShake ? 'animate-shake' : ''}`}>
          {[0, 1, 2, 3].map(i => {
            const isFilled = i < pin.length;
            return (
              <div
                key={i}
                className="rounded-circle transition-all"
                style={{
                  width: '16px',
                  height: '16px',
                  background: isFilled ? '#8B5CF6' : 'rgba(255,255,255,0.15)',
                  border: isFilled ? '2px solid #A78BFA' : '2px solid rgba(255,255,255,0.25)',
                  transform: isFilled ? 'scale(1.18)' : 'scale(1)',
                  boxShadow: isFilled ? '0 0 12px rgba(139, 92, 246, 0.55)' : 'none',
                }}
              />
            );
          })}
        </div>

        {/* Numeric Keypad (4x3 Grid: 1-9, Clear, 0, Del) */}
        <div className="d-flex flex-column gap-2.5 w-100">
          {[
            ['1', '2', '3'],
            ['4', '5', '6'],
            ['7', '8', '9'],
            ['clear', '0', 'del']
          ].map((row, rowIdx) => (
            <div key={rowIdx} className="d-flex justify-content-center gap-3">
              {row.map(val => {
                if (val === 'clear') {
                  return (
                    <button
                      key={val}
                      type="button"
                      className="btn rounded-circle d-flex align-items-center justify-content-center text-dim cursor-pointer transition active:scale-90"
                      style={{
                        width: '68px',
                        height: '68px',
                        background: 'transparent',
                        border: 'none',
                        fontSize: '13px',
                        fontWeight: 600,
                        color: pin.length > 0 ? '#94A3B8' : 'transparent',
                        visibility: pin.length > 0 ? 'visible' : 'hidden',
                      }}
                      onClick={handleClear}
                      title="Clear PIN"
                    >
                      Clear
                    </button>
                  );
                }
                if (val === 'del') {
                  return (
                    <button
                      key={val}
                      type="button"
                      className="btn rounded-circle d-flex align-items-center justify-content-center text-white cursor-pointer transition active:scale-90"
                      style={{
                        width: '68px',
                        height: '68px',
                        background: 'transparent',
                        border: 'none',
                      }}
                      onClick={handleDelete}
                      title="Delete digit"
                    >
                      <Delete size={22} className="text-dim" />
                    </button>
                  );
                }
                return (
                  <button
                    key={val}
                    type="button"
                    className="btn rounded-circle d-flex align-items-center justify-content-center text-white fw-bold fs-4 shadow-sm cursor-pointer transition active:scale-90"
                    style={{
                      width: '68px',
                      height: '68px',
                      background: 'rgba(255, 255, 255, 0.08)',
                      border: '1px solid rgba(255, 255, 255, 0.12)',
                      backdropFilter: 'blur(10px)',
                      WebkitBackdropFilter: 'blur(10px)',
                    }}
                    onClick={() => handleKeyPress(val)}
                  >
                    {val}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {/* Forgot PIN / Sign Out Fallback */}
        {onLogout && (
          <div className="mt-4 pt-2">
            <button
              type="button"
              className="btn btn-sm btn-link text-dim text-decoration-none fs-9 d-flex align-items-center gap-1.5 opacity-75 hover-opacity-100"
              onClick={() => {
                if (window.confirm('Forgot your PIN? This will sign you out so you can log in with your email and password to reset your PIN.')) {
                  onLogout();
                }
              }}
            >
              <LogOut size={13} />
              <span>Forgot PIN? Sign In with Password</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
