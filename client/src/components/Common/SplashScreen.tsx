import React, { useState, useEffect } from 'react';
import { Sparkles, TrendingUp, ShieldCheck, Wallet } from 'lucide-react';
import { haptics } from '../../utils/haptics';

interface SplashScreenProps {
  appName?: string;
  onFinish?: () => void;
  durationMs?: number;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  appName = 'Track Expense',
  onFinish,
  durationMs = 1350,
}) => {
  const [progress, setProgress] = useState(15);
  const [statusText, setStatusText] = useState('Initializing Secure Vault...');
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    // Stage 1: Progress step to 65%
    const t1 = setTimeout(() => {
      setProgress(68);
      setStatusText('Syncing Financial Accounts & Debts...');
    }, durationMs * 0.35);

    // Stage 2: Progress step to 100%
    const t2 = setTimeout(() => {
      setProgress(100);
      setStatusText('Ready to Track');
      try {
        haptics.light();
      } catch {}
    }, durationMs * 0.75);

    // Stage 3: Begin smooth exit animation
    const tExit = setTimeout(() => {
      setIsExiting(true);
    }, durationMs);

    // Stage 4: Trigger onFinish when fade completes
    const tFinish = setTimeout(() => {
      if (onFinish) onFinish();
    }, durationMs + 320);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(tExit);
      clearTimeout(tFinish);
    };
  }, [durationMs, onFinish]);

  return (
    <div
      className="position-fixed top-0 start-0 w-100 h-100 d-flex flex-column align-items-center justify-content-between p-4 overflow-hidden user-select-none"
      style={{
        zIndex: 999999,
        background: 'radial-gradient(ellipse at 50% 30%, #170E38 0%, #0B071A 60%, #06040F 100%)',
        opacity: isExiting ? 0 : 1,
        transform: isExiting ? 'scale(1.04) translateY(-8px)' : 'scale(1) translateY(0)',
        transition: 'opacity 0.35s cubic-bezier(0.16, 1, 0.3, 1), transform 0.35s cubic-bezier(0.16, 1, 0.3, 1)',
        pointerEvents: isExiting ? 'none' : 'auto',
      }}
    >
      {/* Dynamic Ambient Background Glow Orbs */}
      <div
        className="position-absolute rounded-circle pointer-events-none"
        style={{
          width: '320px',
          height: '320px',
          top: '15%',
          left: '50%',
          transform: 'translateX(-50%)',
          background: 'radial-gradient(circle, rgba(124, 58, 237, 0.28) 0%, rgba(16, 185, 129, 0.12) 60%, transparent 80%)',
          filter: 'blur(75px)',
          animation: 'splashGlowOrb 4s ease-in-out infinite',
        }}
      />
      <div
        className="position-absolute rounded-circle pointer-events-none"
        style={{
          width: '240px',
          height: '240px',
          bottom: '20%',
          left: '30%',
          background: 'radial-gradient(circle, rgba(16, 185, 129, 0.18) 0%, transparent 70%)',
          filter: 'blur(65px)',
        }}
      />

      {/* Top Spacer / Subtle Watermark Pill */}
      <div className="pt-3 d-flex align-items-center justify-content-center w-100 position-relative z-1">
        <div
          className="d-inline-flex align-items-center gap-1.5 px-3 py-1 rounded-pill"
          style={{
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.09)',
            backdropFilter: 'blur(12px)',
          }}
        >
          <ShieldCheck size={12} className="text-emerald" />
          <span className="text-white-50" style={{ fontSize: '10px', letterSpacing: '0.08em', fontWeight: 600 }}>
            ENCRYPTED FINANCIAL VAULT
          </span>
        </div>
      </div>

      {/* Center Hero: Glowing Emblem & Shimmering Title */}
      <div className="d-flex flex-column align-items-center text-center my-auto position-relative z-1" style={{ maxWidth: '380px', width: '100%' }}>
        {/* Emblem with Sonar Pulse Rings */}
        <div className="position-relative mb-4 splash-emblem-container" style={{ width: '92px', height: '92px' }}>
          {/* Sonar Expanding Waves */}
          <div className="splash-pulse-ring-1" />
          <div className="splash-pulse-ring-2" />
          <div className="splash-pulse-ring-3" />

          {/* Central 3D Glassmorphic Emblem */}
          <div
            className="w-100 h-100 rounded-4 d-flex align-items-center justify-content-center shadow-lg position-relative"
            style={{
              background: 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 45%, #059669 100%)',
              border: '1.5px solid rgba(255, 255, 255, 0.28)',
              boxShadow: '0 12px 32px rgba(124, 58, 237, 0.45), inset 0 1px 1px rgba(255, 255, 255, 0.4)',
            }}
          >
            {/* Currency Symbol */}
            <span
              className="text-white fw-bolder"
              style={{
                fontSize: '44px',
                lineHeight: 1,
                fontFamily: 'var(--ios-font)',
                textShadow: '0 3px 12px rgba(0, 0, 0, 0.45)',
              }}
            >
              ₹
            </span>

            {/* Sparkle Float Badge */}
            <div
              className="position-absolute d-flex align-items-center justify-content-center rounded-circle splash-sparkle-icon"
              style={{
                top: '-8px',
                right: '-8px',
                width: '26px',
                height: '26px',
                background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                border: '2px solid #0B071A',
                boxShadow: '0 4px 12px rgba(16, 185, 129, 0.4)',
              }}
            >
              <Sparkles size={13} className="text-white" />
            </div>

            {/* Mini Trend Arrow Badge */}
            <div
              className="position-absolute d-flex align-items-center justify-content-center rounded-circle"
              style={{
                bottom: '-6px',
                left: '-6px',
                width: '24px',
                height: '24px',
                background: 'rgba(30, 27, 75, 0.9)',
                border: '1.5px solid rgba(167, 139, 250, 0.4)',
              }}
            >
              <TrendingUp size={12} className="text-emerald" />
            </div>
          </div>
        </div>

        {/* Brand Heading with Shimmer Gradient */}
        <h1
          className="fw-bold tracking-tight mb-2 splash-shimmer-title"
          style={{
            fontSize: '32px',
            lineHeight: 1.15,
            letterSpacing: '-0.035em',
            fontWeight: 800,
          }}
        >
          {appName}
        </h1>

        {/* Tagline Badge */}
        <div
          className="d-inline-flex align-items-center gap-1.5 px-3 py-1.5 rounded-pill mb-3"
          style={{
            background: 'rgba(124, 58, 237, 0.12)',
            border: '1px solid rgba(167, 139, 250, 0.22)',
          }}
        >
          <Wallet size={12} className="text-emerald" />
          <span
            style={{
              fontSize: '11px',
              color: '#C4B5FD',
              fontWeight: 600,
              letterSpacing: '0.04em',
            }}
          >
            DAILY EXPENSE & DEBT MANAGER
          </span>
        </div>

        {/* Subtitle Slogan */}
        <p className="text-dim fs-8 mb-0 px-2" style={{ color: '#94A3B8', maxWidth: '280px' }}>
          Track every rupee • Plan ahead • Master your financial freedom
        </p>
      </div>

      {/* Bottom Progress Bar & Real-time Status */}
      <div className="pb-4 w-100 d-flex flex-column align-items-center position-relative z-1" style={{ maxWidth: '280px' }}>
        {/* Animated Sleek Progress Track */}
        <div
          className="w-100 rounded-pill overflow-hidden position-relative mb-2.5"
          style={{
            height: '4px',
            background: 'rgba(255, 255, 255, 0.08)',
          }}
        >
          <div
            className="h-100 rounded-pill transition-all"
            style={{
              width: `${progress}%`,
              background: 'linear-gradient(90deg, #7C3AED 0%, #A78BFA 50%, #10B981 100%)',
              boxShadow: '0 0 10px rgba(139, 92, 246, 0.7)',
              transition: 'width 0.4s cubic-bezier(0.2, 0.8, 0.2, 1)',
            }}
          />
        </div>

        {/* Status Micro-copy */}
        <div className="d-flex align-items-center gap-2">
          <span
            className="spinner-grow spinner-grow-sm text-emerald"
            role="status"
            style={{ width: '6px', height: '6px', animationDuration: '1s' }}
          />
          <span
            className="text-white-50"
            style={{
              fontSize: '11px',
              fontWeight: 500,
              letterSpacing: '0.02em',
            }}
          >
            {statusText}
          </span>
        </div>
      </div>
    </div>
  );
};
