// ============================================================================
// FINTRACKER UNIFIED THEME SYSTEM (8pt Grid & Inter Typography Standards)
// ============================================================================

export const spacing = {
  xs: 4,    // 4px: Small gaps
  sm: 8,    // 8px: Compact spacing
  md: 12,   // 12px: Component spacing
  lg: 16,   // 16px: Standard padding (mobile page padding)
  xl: 24,   // 24px: Section spacing (tablet page padding)
  xxl: 32,  // 32px: Major section spacing (desktop page padding)
  xxxl: 48, // 48px: Large spacing
} as const;

export const typography = {
  h1: { fontSize: 24, lineHeight: '32px', fontWeight: '700', letterSpacing: '-0.3px' }, // Page heading: 24px, 700
  h2: { fontSize: 20, lineHeight: '28px', fontWeight: '600', letterSpacing: '-0.2px' }, // Section heading: 20px, 600
  h3: { fontSize: 16, lineHeight: '24px', fontWeight: '600' },                          // Card heading: 16px, 600
  body: { fontSize: 14, lineHeight: '20px', fontWeight: '400' },                        // Body text: 14px, 400
  secondary: { fontSize: 13, lineHeight: '18px', fontWeight: '400' },                   // Secondary text: 13px, 400
  label: { fontSize: 12, lineHeight: '16px', fontWeight: '500' },                       // Labels: 12px, 500
  button: { fontSize: 14, lineHeight: '20px', fontWeight: '600' },                      // Buttons: 14px, 600
  input: { fontSize: 16, lineHeight: '24px', fontWeight: '400' },                       // Input fields: 16px
  value: { fontSize: 28, lineHeight: '36px', fontWeight: '700' },                       // Important values: 24-32px, 700
  // Backwards compatibility aliases
  bodyMedium: { fontSize: 14, lineHeight: '20px', fontWeight: '500' },
  bodyBold: { fontSize: 14, lineHeight: '20px', fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: '18px', fontWeight: '400' },
  micro: { fontSize: 11, lineHeight: '14px', fontWeight: '600' },
} as const;

export const lightColors = {
  background: '#F7F8FA',      // Clean light background
  surface: '#FFFFFF',         // Pure white cards
  surfaceHighlight: '#F1F5F9',// Pressed states, subtle tags
  border: '#E2E8F0',          // 1px dividers & card outlines

  textPrimary: '#0F172A',     // Headings & main body
  textSecondary: '#475569',   // Subtitles & descriptions
  textMuted: '#94A3B8',       // Placeholders & disabled text

  primary: '#5F259F',         // PhonePe signature purple
  primaryHover: '#4A1D80',
  primaryText: '#FFFFFF',
  
  success: '#00B386',
  warning: '#FF9800',
  error: '#FA3E54',
  info: '#2563EB',
};

export const darkColors = {
  background: '#0B071A',      // PhonePe Deep Purple canvas
  surface: '#140E2E',         // Elevated card surface
  surfaceHighlight: '#1E173D',
  border: '#34296B',          // Subtle border

  textPrimary: '#FFFFFF',
  textSecondary: '#B8B0D6',
  textMuted: '#7C71A3',

  primary: '#6739B7',
  primaryHover: '#5F259F',
  primaryText: '#FFFFFF',

  success: '#00B386',
  warning: '#FF9800',
  error: '#FA3E54',
  info: '#38BDF8',
};

export const sizes = {
  buttonHeight: 48,           // Minimum height of 48px
  inputHeight: 48,            // 48px
  touchTarget: 44,
  iconSm: 16,
  iconMd: 20,
  iconNav: 22,
  iconLg: 28,
} as const;

export const radius = {
  xs: 4,
  sm: 8,
  md: 12,                     // Button border radius: 12px
  lg: 16,                     // Card border radius: 16px
  xl: 20,                     // Modal border radius: 20px
  xxl: 24,                    // Bottom sheet top radius: 24px
  full: 9999,
} as const;

export const theme = {
  spacing,
  radius,
  sizes,
  typography,
  colors: {
    light: lightColors,
    dark: darkColors,
  },
} as const;

export type Theme = typeof theme;
