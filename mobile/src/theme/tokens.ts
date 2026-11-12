import { Platform } from 'react-native';

export const colors = {
  bgCanvas: '#FAF7F2',
  bgCard: '#FFFFFF',
  bgMuted: '#F2EDE4',
  bgAccentTint: '#F9ECEF',
  textPrimary: '#171412',
  textSecondary: '#4E4640',
  textMuted: '#736A63',
  border: '#E6DFD4',
  borderStrong: '#D4C8B8',
  accent: '#8E3B58',
  accentHover: '#742D47',
  roseGold: '#B25229',
  roseTint: '#FBF1EC',
  danger: '#B33838',
  dangerBg: '#FDF2F2',
  success: '#24684B',
  successBg: '#EFF8F3',
  white: '#FFFFFF',
};

export const fonts = {
  serif: Platform.select({
    ios: 'Georgia',
    android: 'serif',
    default: 'Georgia, serif',
  }),
  sans: Platform.select({
    ios: 'System',
    android: 'sans-serif',
    default: 'system-ui, -apple-system, sans-serif',
  }),
};

export const radii = {
  sm: 10,
  md: 16,
  lg: 22,
  pill: 999,
};
