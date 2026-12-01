import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Bell, X, Sparkles } from 'lucide-react';
import { InAppNotificationPayload } from '../../services/notificationService';
import { SemanticTheme } from '../../theme/tokens';
import { haptics } from '../../utils/haptics';

interface Props {
  theme: SemanticTheme;
}

export const NotificationToast: React.FC<Props> = ({ theme }) => {
  const [currentNotification, setCurrentNotification] = useState<InAppNotificationPayload | null>(null);

  useEffect(() => {
    const handler = (e: any) => {
      const payload: InAppNotificationPayload = e.detail;
      setCurrentNotification(payload);

      // Auto dismiss after 6 seconds
      const timer = setTimeout(() => {
        setCurrentNotification(prev => (prev?.timestamp === payload.timestamp ? null : prev));
      }, 6000);

      return () => clearTimeout(timer);
    };

    window.addEventListener('fintracker_inapp_notification', handler);
    return () => window.removeEventListener('fintracker_inapp_notification', handler);
  }, []);

  if (!currentNotification || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="position-fixed top-0 start-50 translate-middle-x px-3"
      style={{
        maxWidth: '420px',
        width: '100%',
        paddingTop: 'max(16px, calc(env(safe-area-inset-top, 16px) + 10px))',
        pointerEvents: 'none',
        zIndex: 10020,
      }}
    >
      <div
        className="rounded-3xl border shadow-2xl p-3 d-flex align-items-start gap-3 animate-slideDownSpring"
        style={{
          backgroundColor: theme.surfaceCard,
          borderColor: theme.accentPrimary,
          boxShadow: '0 20px 40px rgba(0, 0, 0, 0.45)',
          pointerEvents: 'auto',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
        }}
      >
        <div
          className="rounded-2xl d-flex align-items-center justify-content-center shrink-0"
          style={{
            width: '38px',
            height: '38px',
            backgroundColor: `${theme.accentPrimary}22`,
            color: theme.accentPrimary,
            border: `1px solid ${theme.accentPrimary}44`,
          }}
        >
          <Bell size={18} className="animate-bounce" />
        </div>

        <div className="flex-grow-1 min-w-0">
          <div className="d-flex align-items-center justify-content-between mb-0.5">
            <h6
              className="fs-8 fw-bold mb-0 text-truncate"
              style={{ color: theme.textPrimary }}
            >
              {currentNotification.title}
            </h6>
            <span
              style={{
                fontSize: '10px',
                color: theme.textMuted,
                flexShrink: 0,
                marginLeft: '6px',
              }}
            >
              Just now
            </span>
          </div>
          <p
            className="mb-0"
            style={{
              fontSize: '11px',
              lineHeight: '1.4',
              color: theme.textSecondary,
            }}
          >
            {currentNotification.body}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            haptics.light();
            setCurrentNotification(null);
          }}
          className="btn btn-sm btn-link p-0 text-dim text-hover-white border-0"
          style={{ color: theme.textMuted }}
          aria-label="Dismiss Notification"
        >
          <X size={16} />
        </button>
      </div>
    </div>,
    document.body
  );
};
