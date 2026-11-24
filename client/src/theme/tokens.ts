// ============================================================================
// 3-TIER DESIGN TOKEN SYSTEM (Mirrors mobile theme primitives & semantic)
// ============================================================================

export const PRIMITIVES = {
  colors: {
    slate50: '#F8FAFC',
    slate100: '#F1F5F9',
    slate200: '#E2E8F0',
    slate400: '#94A3B8',
    slate500: '#64748B',
    slate600: '#475569',
    slate800: '#1E293B',
    slate900: '#0F172A',
    obsidian950: '#090D16',
    gray900: '#111827',
    gray800: '#1F2937',
    indigo500: '#6366F1',
    indigo600: '#4F46E5',
    emerald500: '#10B981',
    amber500: '#F59E0B',
    rose500: '#F43F5E',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  radii: { sm: 8, md: 14, lg: 20, xl: 28, full: 9999 },
};

export const SEMANTIC_THEMES = {
  phonepe: {
    name: 'phonepe',
    bgCanvas: '#0B071A',
    surfaceCard: '#140E2E',
    surfaceSubtle: '#1E173D',
    borderHairline: '#34296B',
    textPrimary: '#FFFFFF',
    textSecondary: '#B8B0D6',
    textMuted: '#7C71A3',
    accentPrimary: '#6739B7',
    accentSoft: 'rgba(103, 57, 183, 0.22)',
    accentText: '#FFFFFF',
    statusSuccess: '#00B386',
    statusWarning: '#FF9800',
    statusDanger: '#FA3E54',
    cardShadow: '0 8px 24px rgba(11, 7, 26, 0.6)',
    tabBlurBg: 'rgba(20, 14, 46, 0.85)',
  },
  light: {
    name: 'light',
    bgCanvas: '#F8FAFC',
    surfaceCard: '#FFFFFF',
    surfaceSubtle: '#F1F5F9',
    borderHairline: '#E2E8F0',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#94A3B8',
    accentPrimary: '#4F46E5',
    accentSoft: 'rgba(79, 70, 229, 0.10)',
    accentText: '#FFFFFF',
    statusSuccess: '#10B981',
    statusWarning: '#F59E0B',
    statusDanger: '#F43F5E',
    cardShadow: '0 4px 14px rgba(15, 23, 42, 0.06)',
    tabBlurBg: 'rgba(255, 255, 255, 0.85)',
  },
  dark: {
    name: 'dark',
    bgCanvas: '#090D16',
    surfaceCard: '#111827',
    surfaceSubtle: '#1E293B',
    borderHairline: '#1F2937',
    textPrimary: '#F8FAFC',
    textSecondary: '#94A3B8',
    textMuted: '#64748B',
    accentPrimary: '#6366F1',
    accentSoft: 'rgba(99, 102, 241, 0.16)',
    accentText: '#FFFFFF',
    statusSuccess: '#10B981',
    statusWarning: '#F59E0B',
    statusDanger: '#F43F5E',
    cardShadow: 'none',
    tabBlurBg: 'rgba(17, 24, 39, 0.85)',
  },
};

export type ThemeName = 'phonepe' | 'light' | 'dark';
export type SemanticTheme = typeof SEMANTIC_THEMES['phonepe'];

export * from './theme';

