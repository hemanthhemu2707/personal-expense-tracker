import React, { useState, useEffect, useCallback } from 'react';
import { Lock, Unlock, Delete, Shield, KeyRound, ScanFace, CheckCircle2, AlertCircle } from 'lucide-react';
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
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusType, setStatusType] = useState<'info' | 'error' | 'success'>('info');

  const isBiometricsSupported = typeof window !== 'undefined' && Boolean(window.PublicKeyCredential);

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

  // WebAuthn Native Face ID / Touch ID Authentication
  const handleFaceIdAuth = useCallback(async (isAuto = false) => {
    if (!isBiometricsSupported) {
      if (!isAuto) {
        setStatusMessage('Biometrics not supported on this browser');
        setStatusType('error');
        triggerError();
      }
      return;
    }

    try {
      setIsAuthenticating(true);
      setStatusMessage('Scanning Face ID...');
      setStatusType('info');
      haptics.light();

      // Check if platform authenticator (Apple Face ID / Touch ID) is available
      const isPlatformAvailable = await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      if (!isPlatformAvailable && !isAuto) {
        setStatusMessage('Face ID not enabled on this device. Use PIN.');
        setStatusType('error');
        triggerError();
        setIsAuthenticating(false);
        return;
      }

      const storedCredId = localStorage.getItem('finTracker_biometric_cred_id');

      if (storedCredId) {
        // Unlock with existing Face ID credential
        const challenge = new Uint8Array(32);
        window.crypto.getRandomValues(challenge);

        // Convert base64 credential ID to Uint8Array
        const rawId = Uint8Array.from(atob(storedCredId), c => c.charCodeAt(0));

        const assertion = await navigator.credentials.get({
          publicKey: {
            challenge,
            allowCredentials: [{
              id: rawId,
              type: 'public-key',
              transports: ['internal']
            }],
            userVerification: 'required',
            timeout: 60000,
          }
        });

        if (assertion) {
          haptics.success();
          setStatusMessage('Face ID Verified!');
          setStatusType('success');
          sessionStorage.setItem('finTracker_is_unlocked', 'true');
          setTimeout(() => {
            onUnlock();
          }, 200);
          return;
        }
      } else {
        // First-time Face ID Enrollment on iPhone
        const challenge = new Uint8Array(32);
        window.crypto.getRandomValues(challenge);
        const userId = new Uint8Array(16);
        window.crypto.getRandomValues(userId);

        const newCred = await navigator.credentials.create({
          publicKey: {
            challenge,
            rp: {
              name: 'FinTracker Guard',
              id: window.location.hostname
            },
            user: {
              id: userId,
              name: 'user@fintracker.app',
              displayName: 'FinTracker User'
            },
            pubKeyCredParams: [
              { alg: -7, type: 'public-key' },  // ES256
              { alg: -257, type: 'public-key' } // RS256
            ],
            authenticatorSelection: {
              authenticatorAttachment: 'platform', // Crucial: triggers Apple Face ID / Touch ID native sheet!
              userVerification: 'required',
              residentKey: 'preferred',
            },
            timeout: 60000,
          }
        }) as PublicKeyCredential | null;

        if (newCred) {
          const rawIdBytes = new Uint8Array(newCred.rawId);
          let binary = '';
          for (let i = 0; i < rawIdBytes.byteLength; i++) {
            binary += String.fromCharCode(rawIdBytes[i]);
          }
          const b64 = btoa(binary);

          localStorage.setItem('finTracker_biometric_cred_id', b64);
          localStorage.setItem('finTracker_biometric_enabled', 'true');
          sessionStorage.setItem('finTracker_is_unlocked', 'true');

          haptics.success();
          setStatusMessage('Face ID Linked & Verified!');
          setStatusType('success');
          setTimeout(() => {
            onUnlock();
          }, 200);
          return;
        }
      }
    } catch (err: any) {
      console.warn('Face ID attempt failed:', err);
      if (err?.name === 'NotAllowedError') {
        setStatusMessage('Face ID canceled. Tap Face ID or enter PIN.');
      } else {
        setStatusMessage('Face ID unavailable. Please use PIN.');
      }
      setStatusType('error');
      triggerError();
    } finally {
      setIsAuthenticating(false);
    }
  }, [isBiometricsSupported, onUnlock]);

  // Auto-prompt Face ID on mount if user previously configured it
  useEffect(() => {
    const hasBiometric = localStorage.getItem('finTracker_biometric_enabled') === 'true';
    const savedPin = localStorage.getItem('finTracker_app_lock_pin');

    if (hasBiometric && savedPin && isBiometricsSupported) {
      const timer = setTimeout(() => {
        handleFaceIdAuth(true);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [handleFaceIdAuth, isBiometricsSupported]);

  const handleKeyPress = (num: string) => {
    if (pin.length < 4) {
      haptics.light();
      const nextPin = pin + num;
      setPin(nextPin);

      if (nextPin.length === 4) {
        if (isSettingNewPin) {
          if (!confirmPin) {
            setTimeout(() => {
              setConfirmPin(nextPin);
              setPin('');
              haptics.medium();
            }, 200);
          } else {
            if (nextPin === confirmPin) {
              localStorage.setItem('finTracker_app_lock_pin', nextPin);
              localStorage.setItem('finTracker_app_lock_enabled', 'true');
              localStorage.setItem('finTracker_biometric_enabled', 'true');
              sessionStorage.setItem('finTracker_is_unlocked', 'true');
              haptics.success();
              onUnlock();
            } else {
              triggerError();
              setStatusMessage('PINs do not match. Try again.');
              setStatusType('error');
              setConfirmPin('');
              setPin('');
            }
          }
        } else {
          if (nextPin === storedPin) {
            haptics.success();
            sessionStorage.setItem('finTracker_is_unlocked', 'true');
            onUnlock();
          } else {
            triggerError();
            setStatusMessage('Incorrect PIN. Try again.');
            setStatusType('error');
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
        background: 'radial-gradient(circle at center, #0F172A 0%, #060911 100%)',
        backdropFilter: 'blur(24px)',
        WebkitBackdropFilter: 'blur(24px)',
      }}
    >
      <div className="d-flex flex-column align-items-center text-center" style={{ maxWidth: '340px', width: '100%' }}>
        {/* App Logo & Face ID Quick Tap */}
        <button
          type="button"
          onClick={() => handleFaceIdAuth(false)}
          className="rounded-circle d-flex align-items-center justify-content-center mb-3 text-white border-0 cursor-pointer shadow-lg transition active:scale-90"
          style={{
            width: '68px',
            height: '68px',
            background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
            boxShadow: '0 10px 28px rgba(16, 185, 129, 0.45)',
          }}
          title="Authenticate with Face ID"
        >
          <ScanFace size={32} />
        </button>

        <h5 className="text-white fw-bold mb-1 tracking-tight">FinTracker Guard</h5>
        <span className="text-dim fs-8 mb-3">
          {isSettingNewPin
            ? (confirmPin ? 'Confirm your 4-digit PIN' : 'Create a 4-digit security PIN')
            : 'Authenticate with Face ID or enter PIN'}
        </span>

        {/* Status Feedback Banner */}
        {statusMessage && (
          <div
            className={`px-3 py-1.5 rounded-pill fs-9 fw-semibold mb-3 d-flex align-items-center gap-1.5 animate-fadeIn`}
            style={{
              backgroundColor: statusType === 'error' ? 'rgba(244, 63, 94, 0.15)' : (statusType === 'success' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(99, 102, 241, 0.15)'),
              color: statusType === 'error' ? '#F43F5E' : (statusType === 'success' ? '#10B981' : '#818CF8'),
              border: `1px solid ${statusType === 'error' ? 'rgba(244, 63, 94, 0.3)' : (statusType === 'success' ? 'rgba(16, 185, 129, 0.3)' : 'rgba(99, 102, 241, 0.3)')}`,
            }}
          >
            {statusType === 'error' ? <AlertCircle size={13} /> : (statusType === 'success' ? <CheckCircle2 size={13} /> : <ScanFace size={13} />)}
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Dedicated "Unlock with Face ID" Pill Button */}
        {!isSettingNewPin && isBiometricsSupported && (
          <button
            type="button"
            onClick={() => handleFaceIdAuth(false)}
            disabled={isAuthenticating}
            className="btn btn-sm d-flex align-items-center gap-2 px-3.5 py-2 rounded-pill fs-8 fw-bold border mb-4 cursor-pointer transition active:scale-95 text-white"
            style={{
              backgroundColor: 'rgba(99, 102, 241, 0.18)',
              borderColor: 'rgba(99, 102, 241, 0.45)',
            }}
          >
            <ScanFace size={16} className={isAuthenticating ? 'animate-spin text-indigo-400' : 'text-emerald'} />
            <span>{isAuthenticating ? 'Scanning Face ID...' : 'Unlock with Face ID'}</span>
          </button>
        )}

        {/* 4-Dot PIN Indicator */}
        <div className={`d-flex justify-content-center gap-3.5 mb-4 ${errorShake ? 'animate-shake' : ''}`}>
          {[0, 1, 2, 3].map(i => (
            <div
              key={i}
              className="rounded-circle transition-all"
              style={{
                width: '16px',
                height: '16px',
                background: i < pin.length ? '#10B981' : 'rgba(255,255,255,0.15)',
                border: i < pin.length ? '2px solid #34D399' : '2px solid rgba(255,255,255,0.25)',
                transform: i < pin.length ? 'scale(1.15)' : 'scale(1)',
                boxShadow: i < pin.length ? '0 0 12px rgba(16, 185, 129, 0.5)' : 'none',
              }}
            />
          ))}
        </div>

        {/* Numeric Keypad (iOS Native Style) */}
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
                      className="btn rounded-circle d-flex flex-column align-items-center justify-content-center text-dim cursor-pointer transition active:scale-90"
                      style={{
                        width: '68px',
                        height: '68px',
                        background: 'rgba(255, 255, 255, 0.05)',
                        border: '1px solid rgba(255, 255, 255, 0.1)',
                      }}
                      onClick={() => handleFaceIdAuth(false)}
                      title="Face ID"
                    >
                      <ScanFace size={22} className="text-emerald" />
                      <span className="fs-9 fw-semibold text-white mt-0.5" style={{ fontSize: '9px' }}>
                        Face ID
                      </span>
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
      </div>
    </div>
  );
};
