// ============================================================================
// FINTRACKER UNIFIED THEME SYSTEM (8pt Grid, Semantic 60-30-10 & Apple iOS Guidelines)
// ============================================================================

export const spacing = {
  xs: 4,    // Tight gaps (icon + label)
  sm: 8,    // Related elements (title + subtitle, label + input)
  md: 12,   // Small card padding, list item gaps
  lg: 16,   // Standard screen padding & card padding
  xl: 24,   // Section separation
  xxl: 32,  // Major block separation
  xxxl: 48, // Top/bottom screen breathing room
} as const;

export const typography = {
  h1: { fontSize: 28, lineHeight: '34px', fontWeight: '700', letterSpacing: '-0.5px' }, // Screen titles
  h2: { fontSize: 22, lineHeight: '28px', fontWeight: '700', letterSpacing: '-0.3px' }, // Section headers
  h3: { fontSize: 18, lineHeight: '24px', fontWeight: '600' },                          // Card titles
  body: { fontSize: 16, lineHeight: '24px', fontWeight: '400' },                        // Main reading text & inputs (16px prevents iOS zoom)
  bodyMedium: { fontSize: 16, lineHeight: '24px', fontWeight: '500' },                  // Buttons & emphasized text
  bodyBold: { fontSize: 16, lineHeight: '24px', fontWeight: '600' },                    // Buttons & key stats
  caption: { fontSize: 14, lineHeight: '20px', fontWeight: '400' },                     // Subtitles, timestamps
  label: { fontSize: 12, lineHeight: '16px', fontWeight: '600', letterSpacing: '0.5px' }, // Badges, tabs, tags, field labels
  micro: { fontSize: 11, lineHeight: '14px', fontWeight: '600' },                       // Status badges & micro tags
} as const;

export const lightColors = {
  background: '#F8FAFC',      // Main screen background
  surface: '#FFFFFF',         // Cards, bottom sheets, inputs
  surfaceHighlight: '#F1F5F9',// Pressed states, subtle tags
  border: '#E2E8F0',          // 1px dividers & card outlines

  textPrimary: '#0F172A',     // Headings & main body (High contrast)
  textSecondary: '#475569',   // Subtitles & descriptions
  textMuted: '#94A3B8',       // Placeholders & disabled text

  primary: '#2563EB',         // Main brand color (Buttons, active icons)
  primaryHover: '#1D4ED8',
  primaryText: '#FFFFFF',     // Text inside primary buttons
  
  success: '#16A34A',
  warning: '#D97706',
  error: '#DC2626',
};

export const darkColors = {
  background: '#090D16',      // Deep rich dark (not harsh #000)
  surface: '#131A29',         // Elevated card surface
  surfaceHighlight: '#1E293B',
  border: '#1E293B',          // Subtle border replaces shadows in dark mode

  textPrimary: '#F8FAFC',     // Soft crisp white
  textSecondary: '#94A3B8',
  textMuted: '#64748B',

  primary: '#3B82F6',         // Slightly brighter blue for dark contrast
  primaryHover: '#60A5FA',
  primaryText: '#FFFFFF',

  success: '#22C55E',
  warning: '#F59E0B',
  error: '#EF4444',
};

export const sizes = {
  buttonHeight: 50,
  inputHeight: 50,
  touchTarget: 44,
  iconSm: 16,
  iconMd: 20,
  iconLg: 24,
} as const;

export const radius = {
  xs: 6,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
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
