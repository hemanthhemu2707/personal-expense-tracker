import { palette, spacing, radii, typography } from './primitives';

export const lightTheme = {
  colors: {
    bgCanvas: palette.slate[50],
    surfaceCard: palette.common.white,
    surfaceSubtle: palette.slate[100],
    borderHairline: palette.slate[200],
    textPrimary: palette.slate[900],
    textSecondary: palette.slate[600],
    textMuted: palette.slate[400],
    accentPrimary: palette.indigo[600],
    accentText: palette.common.white,
    shadowColor: 'rgba(15, 23, 42, 0.06)',

    // Status colors
    success: palette.emerald[500],
    warning: palette.amber[500],
    danger: palette.rose[500],
    info: palette.indigo[500],
  },
  spacing,
  radii,
  typography,
  isDark: false,
} as const;

export const darkTheme = {
  colors: {
    bgCanvas: palette.slate[950],
    surfaceCard: '#111827',
    surfaceSubtle: palette.slate[800],
    borderHairline: '#1F2937',
    textPrimary: palette.slate[50],
    textSecondary: palette.slate[400],
    textMuted: palette.slate[500],
    accentPrimary: palette.indigo[500],
    accentText: palette.common.white,
    shadowColor: palette.common.transparent,

    // Status colors
    success: palette.emerald[400],
    warning: palette.amber[400],
    danger: palette.rose[400],
    info: palette.indigo[400],
  },
  spacing,
  radii,
  typography,
  isDark: true,
} as const;

export type AppTheme = typeof lightTheme;
