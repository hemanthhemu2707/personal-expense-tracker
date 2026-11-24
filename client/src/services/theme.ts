export type AppTheme = 'midnight' | 'oled' | 'slate' | 'light' | 'phonepe';

export const THEME_STORAGE_KEY = 'fintracker_theme';

export interface ThemeOption {
  id: AppTheme;
  name: string;
  icon: string;
  desc: string;
  badgeBg: string;
  swatch: string;
}

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'phonepe',
    name: 'PhonePe Purple',
    icon: '🟣',
    desc: 'Signature PhonePe Indigo-Purple & UPI Emerald',
    badgeBg: '#140E2E',
    swatch: 'linear-gradient(135deg, #6739B7 0%, #5f259f 100%)'
  },
  {
    id: 'midnight',
    name: 'Midnight Navy',
    icon: '🌌',
    desc: 'Deep space OLED with emerald & neon accents',
    badgeBg: '#070a13',
    swatch: 'linear-gradient(135deg, #070a13 0%, #141c30 100%)'
  },
  {
    id: 'oled',
    name: 'Pure OLED Black',
    icon: '🖤',
    desc: 'Pitch black zero-power contrast for AMOLED',
    badgeBg: '#000000',
    swatch: 'linear-gradient(135deg, #000000 0%, #18181b 100%)'
  },
  {
    id: 'slate',
    name: 'Titanium Slate',
    icon: '🛡️',
    desc: 'Nordic graphite with cyan & ice highlights',
    badgeBg: '#0b1120',
    swatch: 'linear-gradient(135deg, #0b1120 0%, #1e293b 100%)'
  },
  {
    id: 'light',
    name: 'Clean Daylight',
    icon: '☀️',
    desc: 'Crisp paper white for bright sunny environments',
    badgeBg: '#f8fafc',
    swatch: 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)'
  }
];

export function getSavedTheme(): AppTheme {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved && ['midnight', 'oled', 'slate', 'light', 'phonepe'].includes(saved)) {
      return saved as AppTheme;
    }
  } catch (e) {}
  return 'phonepe';
}

export function applyTheme(theme: AppTheme) {
  try {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-bs-theme', theme === 'light' ? 'light' : 'dark');
    localStorage.setItem(THEME_STORAGE_KEY, theme);

    // Update meta theme-color for iOS Safari status bar and mobile browsers
    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      const colors: Record<AppTheme, string> = {
        phonepe: '#0B071A',
        midnight: '#070a13',
        oled: '#000000',
        slate: '#0b1120',
        light: '#f8fafc'
      };
      metaThemeColor.setAttribute('content', colors[theme] || '#0B071A');
    }
  } catch (e) {
    console.warn('Failed to apply theme:', e);
  }
}
