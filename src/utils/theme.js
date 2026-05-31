// Senior-friendly theme with refined aesthetics
// Large fonts, high contrast, calming colors

export const colors = {
  // Primary palette - calming blue
  primary: '#3B82F6',
  primaryDark: '#2563EB',
  primaryLight: '#DBEAFE',

  // Success - friendly green
  success: '#10B981',
  successLight: '#D1FAE5',

  // Warning/Listening - warm orange
  warning: '#F59E0B',
  warningLight: '#FEF3C7',

  // Error - soft red
  error: '#EF4444',
  errorLight: '#FEE2E2',

  // Neutral palette
  background: '#FAFBFC',
  surface: '#FFFFFF',
  surfaceAlt: '#F1F5F9',
  border: '#E2E8F0',

  // Text
  text: '#1E293B',
  textSecondary: '#64748B',
  textMuted: '#6B7280',
  textOnPrimary: '#FFFFFF',

  // Misc
  white: '#FFFFFF',
  black: '#0F172A',
  overlay: 'rgba(15, 23, 42, 0.5)',
};

export const fonts = {
  xs: 14,
  sm: 16,
  md: 18,
  lg: 22,
  xl: 28,
  xxl: 34,
  title: 40,
};

export const fontWeights = {
  normal: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
};

export const borderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
};

export const shadows = {
  sm: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  lg: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  xl: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
};

// Animation durations
export const animation = {
  fast: 150,
  normal: 250,
  slow: 400,
};

// Pre-composed typography styles
export const typography = {
  title: {
    fontSize: fonts.title,
    fontWeight: fontWeights.bold,
    color: colors.text,
  },
  heading: {
    fontSize: fonts.xxl,
    fontWeight: fontWeights.bold,
    color: colors.text,
  },
  subheading: {
    fontSize: fonts.xl,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  body: {
    fontSize: fonts.lg,
    fontWeight: fontWeights.normal,
    color: colors.text,
    lineHeight: fonts.lg * 1.5,
  },
  bodySmall: {
    fontSize: fonts.md,
    fontWeight: fontWeights.normal,
    color: colors.textSecondary,
    lineHeight: fonts.md * 1.4,
  },
  caption: {
    fontSize: fonts.sm,
    fontWeight: fontWeights.normal,
    color: colors.textMuted,
  },
  label: {
    fontSize: fonts.sm,
    fontWeight: fontWeights.semibold,
    color: colors.text,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
};

// Tab bar specific
export const tabBar = {
  height: 80,
  iconSize: 26,
  labelSize: 14,
  activeColor: colors.primary,
  inactiveColor: colors.textMuted,
  backgroundColor: colors.surface,
  borderColor: colors.border,
};
