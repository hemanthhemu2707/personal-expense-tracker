import React, { useState, useEffect } from 'react';
import { Lock, Unlock, Delete, Shield, KeyRound, Fingerprint } from 'lucide-react';
import { haptics } from '../../utils/haptics';

interface Props {
  onUnlock: () => void;
}

export const AppLockModal: React.FC<Props> = ({ onUnlock }) => {
  const [pin, setPin] = useState('');
  const [errorShake, setErrorShake] = useState(false);
  const [storedPin, setStoredPin] = useState<string | null>(null);
  const [isSettingNewPin, setIsSettingNewPin] = useState(false);
  const [confirmPin, setConfirmPin] = useState('');

  useEffect(() => {
    const saved = localStorage.getItem('finTracker_app_lock_pin');
    if (saved) {
      setStoredPin(saved);
      setIsSettingNewPin(false);
    } else {
      // First time setting PIN
      setIsSettingNewPin(true);
    }
  }, []);

  const handleKeyPress = (num: string) => {
    if (pin.length < 4) {
      haptics.light();
      const nextPin = pin + num;
      setPin(nextPin);

      if (nextPin.length === 4) {
        // Evaluate PIN
        if (isSettingNewPin) {
          if (!confirmPin) {
            // First entry of new PIN, prompt for confirmation
            setTimeout(() => {
              setConfirmPin(nextPin);
              setPin('');
              haptics.medium();
            }, 200);
          } else {
            // Confirming new PIN
            if (nextPin === confirmPin) {
              localStorage.setItem('finTracker_app_lock_pin', nextPin);
              localStorage.setItem('finTracker_app_lock_enabled', 'true');
              sessionStorage.setItem('finTracker_is_unlocked', 'true');
              haptics.success();
              onUnlock();
            } else {
              triggerError();
              setConfirmPin('');
              setPin('');
            }
          }
        } else {
          // Unlocking
          if (nextPin === storedPin) {
            haptics.success();
            sessionStorage.setItem('finTracker_is_unlocked', 'true');
            onUnlock();
          } else {
            triggerError();
            setPin('');
          }
        }
      }
    }
  };

  const handleDelete = () => {
    if (pin.length > 0) {
      haptics.light();
      setPin(pin.slice(0, -1));
    }
  };

  const triggerError = () => {
    haptics.warning();
    setErrorShake(true);
    setTimeout(() => setErrorShake(false), 600);
  };

  return (
    <div
      className="position-fixed top-0 start-0 w-100 h-100 d-flex flex-column align-items-center justify-content-center p-3"
      style={{
        zIndex: 99999,
        background: 'radial-gradient(circle at center, #0f172a 0%, #020617 100%)',
        backdropFilter: 'blur(20px)'
      }}
    >
      <div className="d-flex flex-column align-items-center text-center" style={{ maxWidth: '320px', width: '100%' }}>
        {/* App Logo & Lock Icon */}
        <div
          className="rounded-circle d-flex align-items-center justify-content-center mb-3 text-white shadow-lg"
          style={{ width: '64px', height: '64px', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)' }}
        >
          <Lock size={28} />
        </div>

        <h5 className="text-white fw-bold mb-1">FinTracker Guard</h5>
        <span className="text-dim fs-8 mb-4">
          {isSettingNewPin
            ? (confirmPin ? 'Confirm your 4-digit PIN' : 'Create a 4-digit security PIN')
            : 'Enter PIN to unlock your finances'}
        </span>

        {/* 4-Dot Indicator */}
        <div className={`d-flex justify-content-center gap-3 mb-5 ${errorShake ? 'animate-shake' : ''}`}>
          {[0, 1, 2, 3].map(i => (
            <div
              key={i}
              className="rounded-circle transition-all"
              style={{
                width: '16px',
                height: '16px',
                background: i < pin.length ? '#10b981' : 'rgba(255,255,255,0.15)',
                border: i < pin.length ? '2px solid #34d399' : '2px solid rgba(255,255,255,0.25)',
                transform: i < pin.length ? 'scale(1.15)' : 'scale(1)'
              }}
            />
          ))}
        </div>

        {/* Numeric Keypad (iOS Style) */}
        <div className="d-flex flex-column gap-2.5 w-100">
          {[
            ['1', '2', '3'],
            ['4', '5', '6'],
            ['7', '8', '9'],
            ['bio', '0', 'del']
          ].map((row, rowIdx) => (
            <div key={rowIdx} className="d-flex justify-content-center gap-3">
              {row.map(val => {
                if (val === 'bio') {
                  return (
                    <button
                      key={val}
                      type="button"
                      className="btn rounded-circle d-flex align-items-center justify-content-center text-dim"
                      style={{ width: '68px', height: '68px', background: 'transparent', border: 'none' }}
                      onClick={() => {
                        // WebAuthn or biometrics hint
                        haptics.light();
                      }}
                      title="Biometrics"
                    >
                      <Fingerprint size={24} className="text-emerald opacity-75" />
                    </button>
                  );
                }
                if (val === 'del') {
                  return (
                    <button
                      key={val}
                      type="button"
                      className="btn rounded-circle d-flex align-items-center justify-content-center text-white"
                      style={{ width: '68px', height: '68px', background: 'transparent', border: 'none' }}
                      onClick={handleDelete}
                    >
                      <Delete size={22} className="text-dim" />
                    </button>
                  );
                }
                return (
                  <button
                    key={val}
                    type="button"
                    className="btn rounded-circle d-flex align-items-center justify-content-center text-white fw-semibold fs-4 shadow-sm"
                    style={{
                      width: '68px',
                      height: '68px',
                      background: 'rgba(255, 255, 255, 0.08)',
                      border: '1px solid rgba(255, 255, 255, 0.12)',
                      backdropFilter: 'blur(10px)'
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
      </div>
    </div>
  );
};
