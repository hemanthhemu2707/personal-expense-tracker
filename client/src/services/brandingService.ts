export interface AppBrandingConfig {
  name: string;
  symbol: string;
  colorKey: 'phonepe' | 'emerald' | 'indigo' | 'amber' | 'rose' | 'cyan' | 'purple' | 'dark';
  gradient: string;
  customIconUrl?: string;
}

export const BRANDING_COLORS: Record<string, { label: string; gradient: string; primary: string; shadow: string }> = {
  phonepe: {
    label: 'PhonePe Purple',
    gradient: 'linear-gradient(135deg, #6739B7 0%, #5f259f 100%)',
    primary: '#5f259f',
    shadow: 'rgba(95, 37, 159, 0.4)',
  },
  emerald: {
    label: 'Finance Emerald',
    gradient: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
    primary: '#10B981',
    shadow: 'rgba(16, 185, 129, 0.4)',
  },
  indigo: {
    label: 'Royal Indigo',
    gradient: 'linear-gradient(135deg, #6366F1 0%, #4F46E5 100%)',
    primary: '#6366F1',
    shadow: 'rgba(99, 102, 241, 0.4)',
  },
  amber: {
    label: 'Golden Wealth',
    gradient: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
    primary: '#F59E0B',
    shadow: 'rgba(245, 158, 11, 0.4)',
  },
  rose: {
    label: 'Ruby Rose',
    gradient: 'linear-gradient(135deg, #F43F5E 0%, #E11D48 100%)',
    primary: '#F43F5E',
    shadow: 'rgba(244, 63, 94, 0.4)',
  },
  cyan: {
    label: 'Electric Cyan',
    gradient: 'linear-gradient(135deg, #06B6D4 0%, #0284C7 100%)',
    primary: '#06B6D4',
    shadow: 'rgba(6, 182, 212, 0.4)',
  },
  purple: {
    label: 'Modern Purple',
    gradient: 'linear-gradient(135deg, #A855F7 0%, #7C3AED 100%)',
    primary: '#A855F7',
    shadow: 'rgba(168, 85, 247, 0.4)',
  },
  dark: {
    label: 'Obsidian Slate',
    gradient: 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)',
    primary: '#1E293B',
    shadow: 'rgba(15, 23, 42, 0.6)',
  },
};

export const PRESET_SYMBOLS = [
  '₹', 'Pe', '$', '€', '£', '💎', '⚡', '📈', '🏦', '💳', '🪙', '🔥', '🎯', '🚀', '💼', '💰', '📊'
];

export const PRESET_NAMES = [
  'Track Expense', 'PhonePe', 'FinTracker', 'MyExpense', 'CashFlow', 'BudgetHero', 'WealthPulse', 'Hemanth Fin'
];

const STORAGE_KEY = 'fintracker_app_branding_v2';

export function getSavedBranding(): AppBrandingConfig {
  if (typeof window === 'undefined') {
    return {
      name: 'FinTracker',
      symbol: '₹',
      colorKey: 'emerald',
      gradient: BRANDING_COLORS.emerald.gradient,
    };
  }

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      const colorKey = parsed.colorKey || 'emerald';
      return {
        name: parsed.name || 'FinTracker',
        symbol: parsed.symbol || '₹',
        colorKey,
        gradient: BRANDING_COLORS[colorKey]?.gradient || BRANDING_COLORS.emerald.gradient,
        customIconUrl: parsed.customIconUrl,
      };
    }
  } catch {}

  return {
    name: 'FinTracker',
    symbol: '₹',
    colorKey: 'emerald',
    gradient: BRANDING_COLORS.emerald.gradient,
  };
}

/**
 * Dynamically draws the custom symbol & color onto an in-memory Canvas to set favicon and Apple Touch Icon.
 */
export function generateFaviconDataUrl(symbol: string, primaryColor: string): string {
  if (typeof document === 'undefined') return '';
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    // Draw smooth squircle
    ctx.fillStyle = primaryColor;
    ctx.beginPath();
    ctx.arc(32, 32, 30, 0, Math.PI * 2);
    ctx.fill();

    // Draw symbol
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 34px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(symbol.slice(0, 2), 32, 34);

    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

/**
 * Injects the updated name and icon directly into document.title, favicon, and meta tags.
 */
export function applyBrandingToDOM(config: AppBrandingConfig) {
  if (typeof document === 'undefined') return;

  try {
    // 1. Update Document Title
    document.title = `${config.name} • Expense & Debt Manager`;

    // 2. Generate and update Favicon
    const primary = BRANDING_COLORS[config.colorKey]?.primary || '#10B981';
    const iconUrl = config.customIconUrl || generateFaviconDataUrl(config.symbol, primary);

    if (iconUrl) {
      let iconLink = document.querySelector("link[rel*='icon']") as HTMLLinkElement;
      if (!iconLink) {
        iconLink = document.createElement('link');
        iconLink.rel = 'icon';
        document.head.appendChild(iconLink);
      }
      iconLink.type = 'image/png';
      iconLink.href = iconUrl;

      let appleTouchLink = document.querySelector("link[rel='apple-touch-icon']") as HTMLLinkElement;
      if (!appleTouchLink) {
        appleTouchLink = document.createElement('link');
        appleTouchLink.rel = 'apple-touch-icon';
        document.head.appendChild(appleTouchLink);
      }
      appleTouchLink.href = iconUrl;
    }

    // 3. Update PWA / App title meta tags
    const appNameMeta = document.querySelector("meta[name='application-name']");
    if (appNameMeta) appNameMeta.setAttribute('content', config.name);

    const appleTitleMeta = document.querySelector("meta[name='apple-mobile-web-app-title']");
    if (appleTitleMeta) appleTitleMeta.setAttribute('content', config.name);
  } catch (err) {
    console.warn('Could not apply branding to DOM:', err);
  }
}

export function saveBranding(config: AppBrandingConfig) {
  if (typeof window === 'undefined') return;
  const gradient = BRANDING_COLORS[config.colorKey]?.gradient || BRANDING_COLORS.emerald.gradient;
  const fullConfig: AppBrandingConfig = { ...config, gradient };

  localStorage.setItem(STORAGE_KEY, JSON.stringify(fullConfig));
  applyBrandingToDOM(fullConfig);
  window.dispatchEvent(new CustomEvent('fintracker_branding_changed', { detail: fullConfig }));
}

export function resetBranding(): AppBrandingConfig {
  const defaultConfig: AppBrandingConfig = {
    name: 'FinTracker',
    symbol: '₹',
    colorKey: 'emerald',
    gradient: BRANDING_COLORS.emerald.gradient,
  };
  saveBranding(defaultConfig);
  return defaultConfig;
}
