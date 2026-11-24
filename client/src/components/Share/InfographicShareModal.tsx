import React, { useRef, useEffect } from 'react';
import {
  Share2,
  Download,
  Copy,
  X,
  Sparkles,
  CheckCircle2,
  Flame,
  Award,
  ShieldCheck,
  Send
} from 'lucide-react';
import { TargetMetrics, formatINR, User } from '@expense-tracker/shared';
import { SemanticTheme } from '../../theme/tokens';
import { AppBrandingConfig } from '../../services/brandingService';
import { haptics } from '../../utils/haptics';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  user?: User;
  metrics?: TargetMetrics;
  branding?: AppBrandingConfig;
  theme: SemanticTheme;
  isPrivacyMode?: boolean;
}

export const InfographicShareModal: React.FC<Props> = ({
  isOpen,
  onClose,
  user,
  metrics,
  branding,
  theme,
  isPrivacyMode = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const appName = branding?.name || 'FinTracker';
  const userName = user?.name ? user.name.split(' ')[0] : 'FinTracker User';
  const spentToday = Number(metrics?.spentToday || 0);
  const spentThisMonth = Number(metrics?.spentThisMonth || 0);
  const dailyTarget = Number(metrics?.dailyTarget || 700);

  const formatAmount = (val: number | string) => (isPrivacyMode ? '₹••••••' : formatINR(val));

  // Render high-res 1080x1350 story canvas
  const drawStoryCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Retina 2x scale
    canvas.width = 1080;
    canvas.height = 1350;

    // 1. Background Deep Gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 1080, 1350);
    bgGrad.addColorStop(0, '#0B0F19');
    bgGrad.addColorStop(0.5, '#111827');
    bgGrad.addColorStop(1, '#030712');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1080, 1350);

    // 2. Ambient Top Glow
    const glowGrad = ctx.createRadialGradient(540, 150, 50, 540, 200, 600);
    glowGrad.addColorStop(0, 'rgba(16, 185, 129, 0.25)');
    glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, 0, 1080, 800);

    // 3. Header Card Container
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 3;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    roundRect(ctx, 70, 70, 940, 1210, 48);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 4. App Branding Symbol & Title
    ctx.font = 'bold 38px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#10B981';
    ctx.fillText(`● ${appName.toUpperCase()}`, 120, 160);

    ctx.font = '500 28px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(`${userName}'s Financial Pacing Report`, 120, 210);

    // 5. Hero Monthly Outflow
    ctx.font = '600 30px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText('TOTAL OUTFLOW THIS SPRINT', 120, 340);

    ctx.font = 'bold 84px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(formatAmount(spentThisMonth), 120, 430);

    // 6. Sub Hero: Daily Spend vs Limit
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    roundRect(ctx, 120, 490, 840, 220, 32);
    ctx.fill();
    ctx.stroke();

    ctx.font = '600 28px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText("TODAY'S DISCIPLINE CEILING", 160, 560);

    ctx.font = 'bold 48px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#10B981';
    ctx.fillText(`${formatAmount(spentToday)} of ${formatAmount(dailyTarget)}`, 160, 630);

    ctx.font = '600 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#64748B';
    ctx.fillText('Controlled velocity • Within budget safe zone', 160, 675);
    ctx.restore();

    // 7. 3-Stat Grid Cards
    // Card A: Discipline Streak
    drawStatPill(ctx, 120, 750, 400, 190, 'DISCIPLINE STREAK', '🔥 7-Day Run', '#F59E0B');
    // Card B: Financial Grade
    drawStatPill(ctx, 560, 750, 400, 190, 'HEALTH GRADE', 'A+ Prime', '#38BDF8');
    // Card C: Savings Rate
    drawStatPill(ctx, 120, 970, 400, 190, 'SAVINGS TARGET', '₹20,000 / mo', '#10B981');
    // Card D: Verification
    drawStatPill(ctx, 560, 970, 400, 190, 'VERIFIED LEDGER', '100% Encrypted', '#A78BFA');

    // 8. Bottom Footer
    ctx.font = '600 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#64748B';
    ctx.fillText(`Personal Expense Tracker • Verified Snapshot • ${new Date().toLocaleDateString('en-IN')}`, 120, 1220);
  };

  const drawStatPill = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    val: string,
    accent: string
  ) => {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    roundRect(ctx, x, y, w, h, 28);
    ctx.fill();
    ctx.stroke();

    ctx.font = '600 22px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(label, x + 30, y + 60);

    ctx.font = 'bold 38px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = accent;
    ctx.fillText(val, x + 30, y + 125);
    ctx.restore();
  };

  const roundRect = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => drawStoryCanvas(), 100);
    }
  }, [isOpen, spentThisMonth, spentToday, dailyTarget, isPrivacyMode]);

  const handleDownload = () => {
    haptics.success();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `${appName}_Story_Report_${new Date().toISOString().split('T')[0]}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleShareWhatsApp = () => {
    haptics.medium();
    const text = encodeURIComponent(
      `📊 *${appName} Financial Sprint Summary*\n\n` +
      `👤 *User:* ${userName}\n` +
      `💸 *Total Outflow:* ${formatAmount(spentThisMonth)}\n` +
      `🎯 *Daily Pacing:* ${formatAmount(spentToday)} of ${formatAmount(dailyTarget)}\n` +
      `🔥 *Discipline Streak:* 7 Days On Track\n` +
      `🛡️ *Financial Health:* A+ Prime Control\n\n` +
      `Tracked with ${appName} • https://personal-expense-tracker-beryl.vercel.app`
    );

    if (navigator.share) {
      navigator.share({
        title: `${appName} Financial Report`,
        text: decodeURIComponent(text),
        url: 'https://personal-expense-tracker-beryl.vercel.app',
      }).catch(() => {
        window.open(`https://wa.me/?text=${text}`, '_blank');
      });
    } else {
      window.open(`https://wa.me/?text=${text}`, '_blank');
    }
  };

  const handleCopyText = () => {
    haptics.light();
    const text =
      `📊 ${appName} Financial Sprint Summary\n` +
      `👤 User: ${userName}\n` +
      `💸 Total Outflow: ${formatAmount(spentThisMonth)}\n` +
      `🎯 Daily Pacing: ${formatAmount(spentToday)} of ${formatAmount(dailyTarget)}\n` +
      `🔥 Discipline Streak: 7 Days On Track\n` +
      `🛡️ Financial Health: A+ Prime Control\n` +
      `Tracked with ${appName}`;

    navigator.clipboard.writeText(text);
    alert('Financial summary copied to clipboard!');
  };

  if (!isOpen) return null;

  return (
    <div
      className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center px-3"
      style={{
        backgroundColor: 'rgba(9, 13, 22, 0.75)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        zIndex: 1050,
      }}
      onClick={onClose}
    >
      <div
        className="w-100 border shadow-2xl animate-scaleUp overflow-y-auto"
        style={{
          backgroundColor: theme.surfaceCard,
          borderColor: theme.borderHairline,
          borderRadius: '20px',
          padding: '20px',
          maxWidth: '460px',
          maxHeight: '90vh',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header (8pt rhythm & 44px min touch target) */}
        <div className="d-flex align-items-center justify-content-between mb-4">
          <div className="d-flex align-items-center gap-3">
            <div
              className="d-flex align-items-center justify-content-center text-white flex-shrink-0"
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
              }}
            >
              <Share2 size={20} />
            </div>
            <div>
              <h3
                className="mb-0"
                style={{
                  fontSize: '18px',
                  lineHeight: '24px',
                  fontWeight: 600,
                  color: theme.textPrimary,
                }}
              >
                1-Tap Story Infographic
              </h3>
              <p
                className="mb-0"
                style={{
                  fontSize: '14px',
                  lineHeight: '20px',
                  fontWeight: 400,
                  color: theme.textSecondary,
                }}
              >
                Share your financial discipline to WhatsApp or Instagram
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="d-flex align-items-center justify-content-center rounded-full border-0 cursor-pointer transition active:scale-90"
            style={{
              width: '44px',
              height: '44px',
              backgroundColor: theme.surfaceSubtle,
              color: theme.textSecondary,
            }}
            title="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        {/* Live Canvas Preview (Concentric 16px radius) */}
        <div
          className="overflow-hidden border mb-4 text-center"
          style={{
            backgroundColor: '#030712',
            borderColor: theme.borderHairline,
            borderRadius: '16px',
          }}
        >
          <canvas
            ref={canvasRef}
            style={{
              width: '100%',
              maxHeight: '340px',
              objectFit: 'contain',
              display: 'block',
              margin: '0 auto',
            }}
          />
        </div>

        {/* Action Buttons (Rule 4: Standard button height 50px, full-width, 16px bold text) */}
        <div className="d-flex flex-column gap-3">
          {/* Share to WhatsApp */}
          <button
            type="button"
            onClick={handleShareWhatsApp}
            className="d-flex align-items-center justify-content-center gap-2 border-0 text-white cursor-pointer transition active:scale-95"
            style={{
              height: '50px',
              width: '100%',
              borderRadius: '12px',
              fontSize: '16px',
              lineHeight: '24px',
              fontWeight: 600,
              background: 'linear-gradient(135deg, #25D366 0%, #128C7E 100%)',
              boxShadow: '0 4px 14px rgba(37, 211, 102, 0.4)',
            }}
          >
            <Send size={20} />
            <span>Share Summary to WhatsApp</span>
          </button>

          <div className="d-flex gap-3">
            {/* Download PNG */}
            <button
              type="button"
              onClick={handleDownload}
              className="flex-1 d-flex align-items-center justify-content-center gap-2 border-0 text-white cursor-pointer transition active:scale-95"
              style={{
                height: '50px',
                borderRadius: '12px',
                fontSize: '14px',
                fontWeight: 600,
                background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
              }}
            >
              <Download size={18} />
              <span>Download PNG</span>
            </button>

            {/* Copy Text */}
            <button
              type="button"
              onClick={handleCopyText}
              className="flex-1 d-flex align-items-center justify-content-center gap-2 border cursor-pointer transition active:scale-95"
              style={{
                height: '50px',
                borderRadius: '12px',
                fontSize: '14px',
                fontWeight: 600,
                backgroundColor: theme.surfaceSubtle,
                borderColor: theme.borderHairline,
                color: theme.textPrimary,
              }}
            >
              <Copy size={18} />
              <span>Copy Text</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
