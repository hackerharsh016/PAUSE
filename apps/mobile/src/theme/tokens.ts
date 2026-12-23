/**
 * PAUSE Safe Pay — Obsidian Glass design tokens (`docs/design.md`).
 * Single source of truth for colours, typography, spacing, radii, and motion.
 */

export const Colors = {
  primary: '#C1E7D8',
  onPrimary: '#102B27',
  secondary: '#193C42',
  tertiary: '#E8B978',
  neutral: '#091419',
  background: '#091419',
  backgroundDeep: '#071014',
  surface: '#14272D',
  surfaceRaised: '#20363B',
  surfaceSheet: '#17292E',
  onSurface: '#F4F5EF',
  textSecondary: '#B6C8C8',
  textMuted: '#9BAEB1',
  outline: '#597478',
  glass: 'rgba(255,255,255,0.07)',
  glassBorder: 'rgba(216,242,233,0.16)',
  low: '#C1E7D8',
  lowSurface: '#193A34',
  medium: '#E8B978',
  mediumSurface: '#392F24',
  high: '#F2A19A',
  highSurface: '#40282B',
  disabled: '#43595C',
  onDisabled: '#BBCAC9',
  scrim: 'rgba(7,16,20,0.72)',
} as const;

export const Radii = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  sheet: 28,
  pill: 999,
} as const;

export const Spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  section: 40,
} as const;

export const Typography = {
  display: { fontSize: 40, fontWeight: '700' as const, lineHeight: 46, letterSpacing: -1.2 },
  amount: {
    fontSize: 48,
    fontWeight: '600' as const,
    lineHeight: 54,
    letterSpacing: -1.5,
    fontVariant: ['tabular-nums' as const],
  },
  h1: { fontSize: 28, fontWeight: '700' as const, lineHeight: 35, letterSpacing: -0.6 },
  h2: { fontSize: 20, fontWeight: '600' as const, lineHeight: 27 },
  body: { fontSize: 16, fontWeight: '500' as const, lineHeight: 24 },
  bodySmall: { fontSize: 14, fontWeight: '500' as const, lineHeight: 21 },
  label: { fontSize: 13, fontWeight: '600' as const, lineHeight: 18 },
  caption: { fontSize: 12, fontWeight: '500' as const, lineHeight: 18 },
} as const;

export const Motion = {
  pressMs: 100,
  standardMs: 220,
  sheetMs: 280,
} as const;

export const MIN_TOUCH_TARGET = 48;
export const PRIMARY_BUTTON_HEIGHT = 56;
export const SECONDARY_BUTTON_HEIGHT = 52;
export const BOTTOM_TAB_HEIGHT = 72;
export const BOTTOM_TAB_RESERVED_PADDING = 104;
