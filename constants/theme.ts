// Design tokens for SympTrack
export const Colors = {
  // Primary palette
  primary: '#14B8A6',       // Teal - main brand color
  primaryDark: '#0D9488',
  primaryLight: '#5EEAD4',

  // Background layers
  bg: '#0A0F1C',            // Deep navy background
  bgCard: '#111827',        // Card background
  bgElevated: '#1A2236',   // Elevated surface

  // Borders
  border: '#1E2D45',
  borderLight: '#2A3F5F',

  // Text
  textPrimary: '#F0F4FF',
  textSecondary: '#8B9AB8',
  textMuted: '#4A5568',

  // Risk levels
  riskLow: '#10B981',      // Green
  riskMedium: '#F59E0B',   // Amber
  riskHigh: '#EF4444',     // Red
  riskCritical: '#DC2626',

  // Alert
  critical: '#EF4444',
  criticalBg: 'rgba(239, 68, 68, 0.12)',
  warning: '#F59E0B',
  warningBg: 'rgba(245, 158, 11, 0.12)',
  success: '#10B981',
  successBg: 'rgba(16, 185, 129, 0.12)',

  // Accent
  accent: '#6366F1',       // Indigo for doctor theme
  accentBg: 'rgba(99, 102, 241, 0.12)',

  // Misc
  white: '#FFFFFF',
  black: '#000000',
  overlay: 'rgba(0,0,0,0.5)',
};

export const Fonts = {
  regular: 'System',
  medium: 'System',
  bold: 'System',
  sizes: {
    xs: 11,
    sm: 13,
    md: 15,
    lg: 17,
    xl: 20,
    xxl: 24,
    xxxl: 30,
    display: 36,
  },
  weights: {
    normal: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
    extrabold: '800' as const,
  },
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 999,
};
