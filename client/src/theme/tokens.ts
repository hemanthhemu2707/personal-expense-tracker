// ============================================================================
// FINTECH DESIGN TOKEN SYSTEM (Standardized 8px Grid & Inter Typography)
// Inspired by PhonePe, Google Pay, and CRED fintech mobile standards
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
    purple600: '#5F259F',
    purple700: '#4A1D80',
    emerald500: '#10B981',
    phonepeGreen: '#00B386',
    amber500: '#F59E0B',
    phonepeOrange: '#FF9800',
    rose500: '#F43F5E',
    phonepeRed: '#FA3E54',
  },
  // 8px Spacing System
  spacing: {
    xs: 4,    // Small gaps
    sm: 8,    // Compact spacing
    md: 12,   // Component spacing
    lg: 16,   // Standard padding (mobile padding)
    xl: 24,   // Section spacing (tablet padding)
    xxl: 32,  // Major section spacing (desktop padding)
    xxxl: 48, // Large spacing
  },
  // Border Radius Standards
  radii: {
    xs: 6,
    sm: 8,
    md: 12,   // Button border radius: 12px
    lg: 16,   // Card border radius: 16px
    xl: 20,   // Modal border radius: 20px
    xxl: 24,  // Bottom sheet top radius: 24px
    full: 9999,
  },
  // Heights & Sizing Standards
  sizes: {
    buttonHeight: 48, // Minimum button height: 48px
    inputHeight: 48,  // Input height: 48px
    touchTarget: 44,  // Min touch target: 44px
    iconSm: 16,       // Small action icons: 16-18px
    iconMd: 20,       // Standard icons: 20px
    iconNav: 22,      // Navigation icons: 22-24px
    iconLg: 28,       // Feature icons: 28-32px
  },
  // Typography Standards (Inter primary font)
  typography: {
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    pageHeading: { fontSize: '24px', lineHeight: '32px', fontWeight: '700' },
    sectionHeading: { fontSize: '20px', lineHeight: '28px', fontWeight: '600' },
    cardHeading: { fontSize: '16px', lineHeight: '24px', fontWeight: '600' },
    body: { fontSize: '14px', lineHeight: '20px', fontWeight: '400' },
    secondary: { fontSize: '13px', lineHeight: '18px', fontWeight: '400' },
    label: { fontSize: '12px', lineHeight: '16px', fontWeight: '500' },
    button: { fontSize: '14px', lineHeight: '20px', fontWeight: '600' },
    input: { fontSize: '16px', lineHeight: '24px', fontWeight: '400' }, // 16px prevents iOS zoom
    importantValue: { fontSize: '28px', lineHeight: '36px', fontWeight: '700' },
    heroValue: { fontSize: '32px', lineHeight: '40px', fontWeight: '700' },
  },
};

export const SEMANTIC_THEMES = {
  // 1. PhonePe UPI Signature Theme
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
    accentHover: '#5F259F',
    accentSoft: 'rgba(103, 57, 183, 0.22)',
    accentText: '#FFFFFF',
    statusSuccess: '#00B386',
    statusWarning: '#FF9800',
    statusDanger: '#FA3E54',
    statusInfo: '#38BDF8',
    cardShadow: '0 8px 24px rgba(11, 7, 26, 0.6)',
    tabBlurBg: 'rgba(20, 14, 46, 0.92)',
  },
  // 2. Clean Daylight Light Theme (#F7F8FA background & pure white cards)
  light: {
    name: 'light',
    bgCanvas: '#F7F8FA',
    surfaceCard: '#FFFFFF',
    surfaceSubtle: '#F1F5F9',
    borderHairline: '#E2E8F0',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#94A3B8',
    accentPrimary: '#5F259F',
    accentHover: '#4A1D80',
    accentSoft: 'rgba(95, 37, 159, 0.10)',
    accentText: '#FFFFFF',
    statusSuccess: '#00B386',
    statusWarning: '#FF9800',
    statusDanger: '#FA3E54',
    statusInfo: '#2563EB',
    cardShadow: '0 2px 10px rgba(15, 23, 42, 0.04), 0 1px 3px rgba(15, 23, 42, 0.02)',
    tabBlurBg: 'rgba(255, 255, 255, 0.94)',
  },
  // 3. Obsidian Dark Theme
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
    accentHover: '#4F46E5',
    accentSoft: 'rgba(99, 102, 241, 0.16)',
    accentText: '#FFFFFF',
    statusSuccess: '#10B981',
    statusWarning: '#F59E0B',
    statusDanger: '#F43F5E',
    statusInfo: '#38BDF8',
    cardShadow: 'none',
    tabBlurBg: 'rgba(17, 24, 39, 0.92)',
  },
};

export type ThemeName = 'phonepe' | 'light' | 'dark';
export type SemanticTheme = typeof SEMANTIC_THEMES['phonepe'];

export * from './theme';
