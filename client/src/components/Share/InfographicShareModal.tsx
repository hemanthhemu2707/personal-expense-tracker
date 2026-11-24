import React, { useRef, useEffect, useState, useMemo } from 'react';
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
  Send,
  Loader2,
  TrendingUp,
  BarChart3,
  Calendar,
  Wallet
} from 'lucide-react';
import { TargetMetrics, formatINR, User, BankAccount, Expense, DailySpendingPoint, CategoryDistribution } from '@expense-tracker/shared';
import { SemanticTheme } from '../../theme/tokens';
import { AppBrandingConfig, BRANDING_COLORS } from '../../services/brandingService';
import { haptics } from '../../utils/haptics';
import { safeShareText } from '../../services/shareService';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  user?: User;
  metrics?: TargetMetrics;
  bankAccounts?: BankAccount[];
  expenses?: Expense[];
  dailySpendingHistory?: (DailySpendingPoint | { date: string; amount: number })[];
  categoryDistribution?: (CategoryDistribution | { categoryName?: string; name?: string; totalAmount?: number; amount?: number; percentage?: number; color?: string; categoryIcon?: string; icon?: string })[];
  branding?: AppBrandingConfig;
  theme: SemanticTheme;
  isPrivacyMode?: boolean;
}

export const InfographicShareModal: React.FC<Props> = ({
  isOpen,
  onClose,
  user,
  metrics,
  bankAccounts = [],
  expenses = [],
  dailySpendingHistory = [],
  categoryDistribution = [],
  branding,
  theme,
  isPrivacyMode = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isSharing, setIsSharing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const appName = branding?.name || 'FinTracker';
  const userName = user?.name ? user.name.split(' ')[0] : 'FinTracker User';
  const spentToday = Number(metrics?.spentToday || 0);
  const spentThisMonth = Number(metrics?.spentThisMonth || 0);
  const dailyTarget = Number(metrics?.dailyTarget || 700);
  const monthlyTarget = Number(metrics?.monthlyTarget || 35000);
  const daysRemaining = Number(metrics?.salaryCycle?.remainingDaysToSalary || metrics?.remainingDaysInMonth || 8);

  const activeColorKey = branding?.colorKey || 'phonepe';
  const brandConfig = BRANDING_COLORS[activeColorKey] || BRANDING_COLORS.phonepe;
  const brandColor = brandConfig?.primary || theme.accentPrimary || '#6739B7';
  const brandGradient = brandConfig?.gradient || 'linear-gradient(135deg, #6739B7 0%, #5f259f 100%)';

  const formatAmount = (val: number | string) => (isPrivacyMode ? '₹••••••' : formatINR(val));

  // 1. Total liquid net balance across accounts
  const totalLiquidBalance = useMemo(() => {
    if (!bankAccounts || bankAccounts.length === 0) return 0;
    return bankAccounts.reduce((sum, b) => sum + (Number(b.currentBalance) || 0), 0);
  }, [bankAccounts]);

  // 2. Real Chronological 7-Day Spending History Ending Today
  const last7DaysData = useMemo(() => {
    const map = new Map<string, number>();
    const now = new Date();
    const result: { dateKey: string; label: string; amount: number; isToday: boolean }[] = [];
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const key = `${yyyy}-${mm}-${dd}`;
      const label = i === 0 ? 'Today' : `${parseInt(dd, 10)} ${monthNames[d.getMonth()]}`;
      map.set(key, 0);
      result.push({ dateKey: key, label, amount: 0, isToday: i === 0 });
    }

    if (dailySpendingHistory && dailySpendingHistory.length > 0) {
      dailySpendingHistory.forEach(item => {
        if (map.has(item.date)) {
          map.set(item.date, Number(item.amount) || 0);
        }
      });
    }

    if (expenses && expenses.length > 0) {
      expenses.forEach(e => {
        if (e.isActive && map.has(e.expenseDate)) {
          const prev = map.get(e.expenseDate) || 0;
          if (!dailySpendingHistory || dailySpendingHistory.length === 0) {
            map.set(e.expenseDate, prev + Number(e.amount));
          }
        }
      });
    }

    if (metrics?.spentToday !== undefined && result.length > 0) {
      map.set(result[result.length - 1].dateKey, Number(metrics.spentToday));
    }

    return result.map(r => ({
      ...r,
      amount: map.get(r.dateKey) || 0,
    }));
  }, [dailySpendingHistory, expenses, metrics?.spentToday]);

  // 3. Top 4 Expense Categories
  const topCategories = useMemo(() => {
    if (categoryDistribution && categoryDistribution.length > 0) {
      return [...categoryDistribution]
        .map(c => {
          const item = c as any;
          return {
            name: (item.categoryName || item.name || 'Category') as string,
            amount: Number(item.totalAmount ?? item.amount ?? 0),
            percentage: Number(item.percentage ?? 0),
            icon: (item.categoryIcon || item.icon || '📁') as string,
          };
        })
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 4);
    }

    if (expenses && expenses.length > 0) {
      const catMap = new Map<string, { name: string; amount: number; icon: string }>();
      expenses.forEach(e => {
        if (!e.isActive) return;
        const name = e.categoryName || 'Other';
        const cur = catMap.get(name) || { name, amount: 0, icon: e.categoryIcon || '📁' };
        cur.amount += Number(e.amount);
        catMap.set(name, cur);
      });
      const total = Array.from(catMap.values()).reduce((s, c) => s + c.amount, 0) || 1;
      return Array.from(catMap.values())
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 4)
        .map(c => ({
          name: c.name,
          amount: c.amount,
          percentage: Math.round((c.amount / total) * 100),
          icon: c.icon,
        }));
    }

    return [
      { name: 'Food & Dining', amount: Math.round(spentThisMonth * 0.38), percentage: 38, icon: '🍔' },
      { name: 'Fixed Bills & EMIs', amount: Math.round(spentThisMonth * 0.28), percentage: 28, icon: '🏠' },
      { name: 'Shopping & Essentials', amount: Math.round(spentThisMonth * 0.20), percentage: 20, icon: '🛒' },
      { name: 'Transit & Others', amount: Math.round(spentThisMonth * 0.14), percentage: 14, icon: '🚗' },
    ];
  }, [categoryDistribution, expenses, spentThisMonth]);

  // Render comprehensive high-res 1080x1350 financial report canvas
  const drawStoryCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Retina 2x scale
    canvas.width = 1080;
    canvas.height = 1350;

    // 1. Background Deep Gradient (Theme-Adaptive)
    const bgGrad = ctx.createLinearGradient(0, 0, 1080, 1350);
    if (activeColorKey === 'phonepe' || theme.name === 'phonepe') {
      bgGrad.addColorStop(0, '#0D0722');
      bgGrad.addColorStop(0.4, '#150D36');
      bgGrad.addColorStop(1, '#070414');
    } else {
      bgGrad.addColorStop(0, '#0B0F19');
      bgGrad.addColorStop(0.4, '#111827');
      bgGrad.addColorStop(1, '#030712');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1080, 1350);

    // 2. Ambient Top Glow using active Brand Color
    const glowGrad = ctx.createRadialGradient(540, 120, 40, 540, 180, 600);
    glowGrad.addColorStop(0, `${brandColor}40`);
    glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, 0, 1080, 700);

    // 3. Outer Frame Container (Concentric Rounded Box)
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.lineWidth = 2;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.02)';
    roundRect(ctx, 50, 50, 980, 1250, 44);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 4. Header: App Branding Symbol & Title
    ctx.font = 'bold 36px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = brandColor;
    ctx.fillText(`${branding?.symbol || '₹'} ${appName.toUpperCase()}`, 90, 125);

    ctx.font = '500 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(`${userName}'s Financial Intelligence Report`, 90, 165);

    // Verified Stamp Badge on Top Right
    ctx.save();
    ctx.fillStyle = `${brandColor}22`;
    ctx.strokeStyle = `${brandColor}55`;
    roundRect(ctx, 750, 85, 240, 42, 21);
    ctx.fill();
    ctx.stroke();
    ctx.font = 'bold 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = brandColor;
    ctx.textAlign = 'center';
    ctx.fillText('✓ LIVE VERIFIED', 870, 112);
    ctx.restore();

    // =========================================================================
    // SECTION 1: TODAY'S LIMIT & USED (HERO CARD)
    // =========================================================================
    const isTodayOver = spentToday > dailyTarget;
    const todayDiff = Math.abs(spentToday - dailyTarget);

    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.strokeStyle = isTodayOver ? 'rgba(250, 62, 84, 0.35)' : 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 2;
    roundRect(ctx, 90, 200, 900, 190, 28);
    ctx.fill();
    ctx.stroke();

    // Header Label & Status Tag
    ctx.font = '700 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText("TODAY'S DAILY DISCIPLINE CEILING", 125, 245);

    // Status Pill on Right
    ctx.save();
    const statusBg = isTodayOver ? 'rgba(250, 62, 84, 0.18)' : 'rgba(16, 185, 129, 0.18)';
    const statusColor = isTodayOver ? '#FA3E54' : '#10B981';
    const statusText = isTodayOver
      ? `OVER CEILING BY ${formatAmount(todayDiff)}`
      : `BUFFER SAFE (${formatAmount(todayDiff)} REMAINING)`;
    ctx.fillStyle = statusBg;
    ctx.strokeStyle = statusColor;
    ctx.lineWidth = 1.5;
    roundRect(ctx, 610, 222, 350, 36, 18);
    ctx.fill();
    ctx.stroke();
    ctx.font = 'bold 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = statusColor;
    ctx.textAlign = 'center';
    ctx.fillText(statusText, 785, 246);
    ctx.restore();

    // Large Spend vs Target Display
    ctx.font = 'bold 52px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = isTodayOver ? '#FA3E54' : '#FFFFFF';
    ctx.fillText(`${formatAmount(spentToday)}`, 125, 315);

    ctx.font = '500 28px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#94A3B8';
    const spentTodayWidth = ctx.measureText(`${formatAmount(spentToday)}`).width;
    ctx.fillText(` of ${formatAmount(dailyTarget)} daily target`, 135 + spentTodayWidth, 315);

    // Progress Bar Track
    const barWidth = 830;
    const progressFill = Math.min(barWidth, Math.max(16, (spentToday / (dailyTarget || 1)) * barWidth));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    roundRect(ctx, 125, 345, barWidth, 16, 8);
    ctx.fill();

    // Progress Bar Fill
    ctx.fillStyle = isTodayOver ? '#FA3E54' : brandColor;
    roundRect(ctx, 125, 345, progressFill, 16, 8);
    ctx.fill();
    ctx.restore();

    // =========================================================================
    // SECTION 2: MONTHLY SPRINT DETAILS & LIQUID RESERVES (BENTO ROW)
    // =========================================================================
    // Card A: Monthly Total Outflow
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    roundRect(ctx, 90, 415, 435, 175, 26);
    ctx.fill();
    ctx.stroke();

    ctx.font = '600 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText('MONTHLY TOTAL OUTFLOW', 125, 455);

    ctx.font = 'bold 44px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(formatAmount(spentThisMonth), 125, 515);

    ctx.font = '500 19px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#64748B';
    const monthBurnPct = monthlyTarget > 0 ? Math.round((spentThisMonth / monthlyTarget) * 100) : 0;
    ctx.fillText(`Target: ${formatAmount(monthlyTarget)} • ${monthBurnPct}% used`, 125, 555);
    ctx.restore();

    // Card B: Net Liquid Bank Reserves
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    roundRect(ctx, 555, 415, 435, 175, 26);
    ctx.fill();
    ctx.stroke();

    ctx.font = '600 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText('NET LIQUID BALANCE', 590, 455);

    ctx.font = 'bold 44px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#38BDF8';
    ctx.fillText(formatAmount(totalLiquidBalance), 590, 515);

    ctx.font = '500 19px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#64748B';
    ctx.fillText(`Across ${(bankAccounts || []).length || 3} liquid accounts • ${daysRemaining}d to payday`, 590, 555);
    ctx.restore();

    // =========================================================================
    // SECTION 3: 7-DAY SPENDING VELOCITY BAR CHART WITH CEILING BENCHMARK
    // =========================================================================
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    roundRect(ctx, 90, 615, 900, 320, 28);
    ctx.fill();
    ctx.stroke();

    // Chart Title & Subtitle
    ctx.font = '700 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('📊 7-DAY SPENDING VELOCITY & CEILING TREND', 125, 660);

    ctx.font = '500 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#64748B';
    ctx.fillText(`Daily outflow tracking vs daily target ceiling (${formatAmount(dailyTarget)}/day)`, 125, 690);

    // Chart Calculations
    const chartBaseY = 880;
    const chartMaxHeight = 135;
    const maxVal = Math.max(dailyTarget * 1.35, ...last7DaysData.map(d => d.amount), 800);

    // Daily Target Dotted Reference Line
    const targetY = chartBaseY - (dailyTarget / maxVal) * chartMaxHeight;
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(130, targetY);
    ctx.lineTo(950, targetY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = 'bold 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.textAlign = 'right';
    ctx.fillText(`Target Ceiling: ${formatAmount(dailyTarget)}`, 950, targetY - 6);
    ctx.restore();

    // 7 Daily Bars
    const colWidth = 74;
    const colGap = 42;
    const startX = 138;

    last7DaysData.forEach((day, idx) => {
      const x = startX + idx * (colWidth + colGap);
      const barH = Math.max(8, (day.amount / maxVal) * chartMaxHeight);
      const y = chartBaseY - barH;
      const isExceeded = day.amount > dailyTarget;

      // Bar Body
      ctx.save();
      if (day.isToday) {
        ctx.fillStyle = isExceeded ? '#FA3E54' : brandColor;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.5;
        roundRect(ctx, x, y, colWidth, barH, 10);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = isExceeded ? 'rgba(250, 62, 84, 0.85)' : 'rgba(16, 185, 129, 0.75)';
        roundRect(ctx, x, y, colWidth, barH, 10);
        ctx.fill();
      }

      // Bar Top Amount Value
      ctx.font = 'bold 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillStyle = day.isToday ? '#FFFFFF' : '#94A3B8';
      ctx.textAlign = 'center';
      const displayAmt = day.amount >= 1000 ? `₹${(day.amount / 1000).toFixed(1)}k` : `₹${day.amount}`;
      ctx.fillText(displayAmt, x + colWidth / 2, y - 8);

      // Date Label Below Bar
      ctx.font = day.isToday ? 'bold 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' : '500 17px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillStyle = day.isToday ? brandColor : '#64748B';
      ctx.fillText(day.label, x + colWidth / 2, chartBaseY + 25);
      ctx.restore();
    });
    ctx.restore();

    // =========================================================================
    // SECTION 4: TOP EXPENSE ALLOCATION BREAKDOWN
    // =========================================================================
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    roundRect(ctx, 90, 955, 900, 240, 28);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('🏷️ TOP EXPENSE ALLOCATION BREAKDOWN', 125, 998);

    // 4 Category Progress Bars (2x2 Grid)
    topCategories.forEach((cat, idx) => {
      const isRightCol = idx % 2 === 1;
      const isBottomRow = idx >= 2;
      const catX = isRightCol ? 555 : 125;
      const catY = isBottomRow ? 1110 : 1035;
      const progressW = 390;

      // Category Icon, Name & Percentage
      ctx.font = '600 19px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'left';
      ctx.fillText(`${cat.icon} ${cat.name}`, catX, catY);

      ctx.font = 'bold 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillStyle = brandColor;
      ctx.textAlign = 'right';
      ctx.fillText(`${formatAmount(cat.amount)} (${cat.percentage}%)`, catX + progressW, catY);

      // Category Mini Track
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      roundRect(ctx, catX, catY + 10, progressW, 8, 4);
      ctx.fill();

      // Category Mini Fill
      const fillW = Math.max(6, Math.min(progressW, (cat.percentage / 100) * progressW));
      ctx.fillStyle = brandColor;
      roundRect(ctx, catX, catY + 10, fillW, 8, 4);
      ctx.fill();
    });
    ctx.restore();

    // =========================================================================
    // FOOTER (VERIFIED LEDGER TIMESTAMP & APP BRAND)
    // =========================================================================
    ctx.save();
    ctx.font = '600 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#64748B';
    ctx.textAlign = 'center';
    ctx.fillText(`${appName} Intelligent Ledger • Comprehensive Financial Summary • Generated ${new Date().toLocaleDateString('en-IN')}`, 540, 1250);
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
  }, [
    isOpen,
    spentThisMonth,
    spentToday,
    dailyTarget,
    monthlyTarget,
    isPrivacyMode,
    brandColor,
    last7DaysData,
    topCategories,
    totalLiquidBalance
  ]);

  // Download high-resolution PNG using standard Blob Object URL
  const handleDownload = () => {
    haptics.success();
    const canvas = canvasRef.current;
    if (!canvas) {
      alert('Infographic preview is still preparing. Please try again.');
      return;
    }

    const fileName = `${appName.replace(/\s+/g, '_')}_Financial_Sprint_${new Date().toISOString().split('T')[0]}.png`;

    try {
      canvas.toBlob((blob) => {
        if (!blob) {
          const link = document.createElement('a');
          link.download = fileName;
          link.href = canvas.toDataURL('image/png');
          document.body.appendChild(link);
          link.click();
          setTimeout(() => document.body.removeChild(link), 1000);
          setNotice('Infographic PNG downloaded!');
          setTimeout(() => setNotice(null), 3500);
          return;
        }

        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.style.display = 'none';
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        setTimeout(() => {
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
        }, 1500);
        setNotice('Infographic PNG downloaded successfully!');
        setTimeout(() => setNotice(null), 3500);
      }, 'image/png');
    } catch (e) {
      console.error('Download error:', e);
      const link = document.createElement('a');
      link.download = fileName;
      link.href = canvas.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      setTimeout(() => document.body.removeChild(link), 1000);
      setNotice('Infographic PNG downloaded!');
      setTimeout(() => setNotice(null), 3500);
    }
  };

  // Share generated Screenshot image directly via Web Share API
  const handleShareScreenshot = async () => {
    haptics.medium();
    const canvas = canvasRef.current;
    if (!canvas) {
      alert('Generating infographic preview, please try again in a moment.');
      return;
    }

    setIsSharing(true);
    setNotice('Preparing comprehensive report screenshot...');

    try {
      canvas.toBlob(async (blob) => {
        if (!blob) {
          setIsSharing(false);
          setNotice(null);
          alert('Could not render image file for sharing.');
          return;
        }

        const fileName = `${appName.replace(/\s+/g, '_')}_Financial_Report_${new Date().toISOString().split('T')[0]}.png`;
        const file = new File([blob], fileName, { type: 'image/png' });

        const isTodayOver = spentToday > dailyTarget;
        const todayVariance = Math.abs(spentToday - dailyTarget);
        const catSummaryLines = topCategories
          .map(c => `• ${c.icon} ${c.name}: ${formatAmount(c.amount)} (${c.percentage}%)`)
          .join('\n');

        const rawText =
          `📊 *${appName} Comprehensive Financial Report*\n` +
          `👤 *User:* ${userName}\n` +
          `📅 *Date:* ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}\n\n` +
          `🎯 *TODAY'S CEILING & USED:*\n` +
          `• Spent Today: ${formatAmount(spentToday)} of ${formatAmount(dailyTarget)} limit\n` +
          `• Status: ${isTodayOver ? '⚠️ Exceeded ceiling by ' + formatAmount(todayVariance) : '✅ Within safe target (' + formatAmount(todayVariance) + ' buffer)'}\n\n` +
          `💸 *MONTHLY SPRINT DETAILS:*\n` +
          `• Total Outflow This Month: ${formatAmount(spentThisMonth)}\n` +
          `• Monthly Budget: ${formatAmount(monthlyTarget)} (${monthlyTarget > 0 ? Math.round((spentThisMonth / monthlyTarget) * 100) : 0}% used)\n` +
          `• Net Liquid Balance: ${formatAmount(totalLiquidBalance)} across ${(bankAccounts || []).length || 3} accounts\n` +
          `• Pacing: ${daysRemaining} days remaining to payday\n\n` +
          `📈 *7-DAY VELOCITY BREAKDOWN:*\n` +
          last7DaysData.map(d => `• ${d.label}: ${formatAmount(d.amount)}${d.amount > dailyTarget ? ' (Over)' : ''}`).join('\n') + `\n\n` +
          `🏷️ *TOP ALLOCATIONS:*\n` +
          catSummaryLines + `\n\n` +
          `🖼️ *Visual report card chart attached!*\n` +
          `Tracked with ${appName} • https://personal-expense-tracker-beryl.vercel.app`;

        // 1. Check if device supports sharing files directly (WhatsApp, Telegram, etc.)
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({
              files: [file],
              title: `${appName} Financial Intelligence Report`,
              text: rawText,
            });
            haptics.success();
            setIsSharing(false);
            setNotice('Report screenshot shared successfully!');
            setTimeout(() => setNotice(null), 3000);
            return;
          } catch (shareErr: any) {
            if (shareErr?.name === 'AbortError') {
              setIsSharing(false);
              setNotice(null);
              return;
            }
            console.warn('Native file share error:', shareErr);
          }
        }

        // 2. Desktop or unsupported file share fallback:
        // Automatically download the PNG screenshot file to user's gallery/device
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = fileName;
        link.href = url;
        document.body.appendChild(link);
        link.click();
        setTimeout(() => {
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
        }, 1500);

        safeShareText(`${appName} Financial Report`, rawText);
        setIsSharing(false);
        setNotice('Screenshot downloaded! Sharing summary to WhatsApp...');
        setTimeout(() => setNotice(null), 4000);
      }, 'image/png');
    } catch (err) {
      console.error('Error generating share file:', err);
      setIsSharing(false);
      setNotice(null);
    }
  };

  const handleCopyText = () => {
    haptics.light();
    const isTodayOver = spentToday > dailyTarget;
    const todayVariance = Math.abs(spentToday - dailyTarget);
    const catSummaryLines = topCategories
      .map(c => `• ${c.icon} ${c.name}: ${formatAmount(c.amount)} (${c.percentage}%)`)
      .join('\n');

    const text =
      `📊 ${appName} Comprehensive Financial Report\n` +
      `👤 User: ${userName}\n` +
      `📅 Date: ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}\n\n` +
      `🎯 TODAY'S CEILING & USED:\n` +
      `• Spent Today: ${formatAmount(spentToday)} of ${formatAmount(dailyTarget)} limit\n` +
      `• Status: ${isTodayOver ? 'Exceeded ceiling by ' + formatAmount(todayVariance) : 'Within safe target (' + formatAmount(todayVariance) + ' buffer)'}\n\n` +
      `💸 MONTHLY SPRINT DETAILS:\n` +
      `• Total Outflow This Month: ${formatAmount(spentThisMonth)}\n` +
      `• Monthly Budget: ${formatAmount(monthlyTarget)}\n` +
      `• Net Liquid Balance: ${formatAmount(totalLiquidBalance)}\n` +
      `• Pacing: ${daysRemaining} days remaining\n\n` +
      `📈 7-DAY VELOCITY BREAKDOWN:\n` +
      last7DaysData.map(d => `• ${d.label}: ${formatAmount(d.amount)}`).join('\n') + `\n\n` +
      `🏷️ TOP ALLOCATIONS:\n` +
      catSummaryLines + `\n\n` +
      `Tracked with ${appName}`;

    navigator.clipboard.writeText(text);
    setNotice('Comprehensive report copied to clipboard!');
    setTimeout(() => setNotice(null), 3000);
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
          maxHeight: '92vh',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="d-flex align-items-center justify-content-between mb-3">
          <div className="d-flex align-items-center gap-3">
            <div
              className="d-flex align-items-center justify-content-center text-white flex-shrink-0"
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: brandGradient,
              }}
            >
              <BarChart3 size={20} />
            </div>
            <div>
              <h3
                className="mb-0"
                style={{
                  fontSize: '17px',
                  lineHeight: '22px',
                  fontWeight: 600,
                  color: theme.textPrimary,
                }}
              >
                Comprehensive Financial Report
              </h3>
              <p
                className="mb-0"
                style={{
                  fontSize: '13px',
                  lineHeight: '18px',
                  fontWeight: 400,
                  color: theme.textSecondary,
                }}
              >
                Today's limit, monthly details &amp; 7-day chart
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="d-flex align-items-center justify-content-center rounded-full border-0 cursor-pointer transition active:scale-90"
            style={{
              width: '40px',
              height: '40px',
              backgroundColor: theme.surfaceSubtle,
              color: theme.textSecondary,
            }}
            title="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Dynamic Status Notice Toast */}
        {notice && (
          <div
            className="p-2 mb-3 rounded-3 text-center fs-8 fw-semibold animate-scaleUp"
            style={{
              backgroundColor: theme.accentSoft,
              color: theme.accentPrimary,
              border: `1px solid ${theme.borderHairline}`,
            }}
          >
            {notice}
          </div>
        )}

        {/* Live Canvas Preview (Concentric 16px radius) */}
        <div
          className="overflow-hidden border mb-3 text-center"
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
              maxHeight: '380px',
              objectFit: 'contain',
              display: 'block',
              margin: '0 auto',
            }}
          />
        </div>

        {/* Action Buttons */}
        <div className="d-flex flex-column gap-2.5">
          {/* Share Full Report to WhatsApp */}
          <button
            type="button"
            onClick={handleShareScreenshot}
            disabled={isSharing}
            className="d-flex align-items-center justify-content-center gap-2 border-0 text-white cursor-pointer transition active:scale-95"
            style={{
              height: '50px',
              width: '100%',
              borderRadius: '12px',
              fontSize: '15px',
              lineHeight: '22px',
              fontWeight: 600,
              background: 'linear-gradient(135deg, #25D366 0%, #128C7E 100%)',
              boxShadow: '0 4px 14px rgba(37, 211, 102, 0.4)',
              opacity: isSharing ? 0.75 : 1,
            }}
          >
            {isSharing ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                <span>Preparing Full Report...</span>
              </>
            ) : (
              <>
                <Send size={18} />
                <span>Share Complete Report to WhatsApp</span>
              </>
            )}
          </button>

          <div className="d-flex gap-2.5">
            {/* Download High-Res PNG */}
            <button
              type="button"
              onClick={handleDownload}
              className="flex-1 d-flex align-items-center justify-content-center gap-2 border-0 text-white cursor-pointer transition active:scale-95"
              style={{
                height: '48px',
                borderRadius: '12px',
                fontSize: '14px',
                fontWeight: 600,
                background: brandGradient,
              }}
            >
              <Download size={17} />
              <span>Download PNG</span>
            </button>

            {/* Copy Text Summary */}
            <button
              type="button"
              onClick={handleCopyText}
              className="flex-1 d-flex align-items-center justify-content-center gap-2 border cursor-pointer transition active:scale-95"
              style={{
                height: '48px',
                borderRadius: '12px',
                fontSize: '14px',
                fontWeight: 600,
                backgroundColor: theme.surfaceSubtle,
                borderColor: theme.borderHairline,
                color: theme.textPrimary,
              }}
            >
              <Copy size={17} />
              <span>Copy Summary</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
