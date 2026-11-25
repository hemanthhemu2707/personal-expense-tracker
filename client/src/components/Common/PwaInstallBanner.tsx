import React, { useState, useEffect } from 'react';
import { Download, X, Smartphone, Sparkles } from 'lucide-react';
import { SemanticTheme } from '../../theme/tokens';
import { AppBrandingConfig } from '../../services/brandingService';
import { haptics } from '../../utils/haptics';

interface Props {
  theme: SemanticTheme;
  branding?: AppBrandingConfig;
}

export const PwaInstallBanner: React.FC<Props> = ({ theme, branding }) => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    // Check if already installed / standalone
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;

    if (isStandalone) return;

    // Check if user dismissed recently (7 days)
    const dismissedAt = localStorage.getItem('fintracker_pwa_dismissed');
    if (dismissedAt) {
      const days = (Date.now() - parseInt(dismissedAt, 10)) / (1000 * 60 * 60 * 24);
      if (days < 7) return;
    }

    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowBanner(true);
    };

    window.addEventListener('beforeinstallprompt', handler);

    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    haptics.medium();
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setShowBanner(false);
    }
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    haptics.light();
    setShowBanner(false);
    localStorage.setItem('fintracker_pwa_dismissed', Date.now().toString());
  };

  if (!showBanner || !deferredPrompt) return null;

  return (
    <div
      className="p-3 mx-3 mb-3 rounded-2xl border d-flex align-items-center justify-content-between gap-3 animate-slideUpSpring"
      style={{
        backgroundColor: theme.surfaceCard,
        borderColor: theme.borderHairline,
        boxShadow: theme.cardShadow,
      }}
    >
      <div className="d-flex align-items-center gap-2.5 min-w-0">
        <div
          className="w-10 h-10 rounded-xl d-flex align-items-center justify-content-center text-white flex-shrink-0"
          style={{ background: 'linear-gradient(135deg, #6739B7 0%, #5F259F 100%)' }}
        >
          <Smartphone size={20} />
        </div>
        <div className="min-w-0">
          <div className="d-flex align-items-center gap-1.5">
            <span className="fw-bold fs-7 text-nowrap" style={{ color: theme.textPrimary }}>
              Install {branding?.name || 'FinTracker'}
            </span>
            <span
              className="px-1.5 py-0.5 rounded-full fs-9 fw-bold"
              style={{ backgroundColor: `${theme.accentPrimary}25`, color: theme.accentPrimary }}
            >
              App
            </span>
          </div>
          <span className="fs-9 d-block text-truncate" style={{ color: theme.textSecondary }}>
            Add to home screen for full-screen offline logging
          </span>
        </div>
      </div>

      <div className="d-flex align-items-center gap-2 flex-shrink-0">
        <button
          type="button"
          onClick={handleInstall}
          className="btn btn-sm text-white fw-bold d-flex align-items-center gap-1 px-3 py-1.5 rounded-pill border-0 transition active:scale-95"
          style={{ backgroundColor: theme.accentPrimary }}
        >
          <Download size={14} />
          <span>Install</span>
        </button>

        <button
          type="button"
          onClick={handleDismiss}
          className="btn btn-sm d-flex align-items-center justify-content-center rounded-circle border-0 p-1"
          style={{ color: theme.textMuted, width: '28px', height: '28px' }}
          aria-label="Dismiss"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
};
