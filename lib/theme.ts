/**
 * Central design tokens — "LinguaFlow" warm brand.
 * Cream canvas + terracotta primary, warm neutrals. Light theme only
 * (matches userInterfaceStyle: "light" in app.json).
 */
export const colors = {
  /** Warm cream app canvas. */
  page: '#F6EEE3',
  /** Card/panel background — white cards read as raised panels on `page`. */
  bg: '#FFFFFF',
  surface: '#FBF6EF',
  surfaceAlt: '#F1E7D9',
  border: '#E7DAC9',
  text: '#2E2620',
  textMuted: '#8C7D6E',
  textFaint: '#B3A493',
  /** Terracotta — primary actions + brand. */
  primary: '#C25B3E',
  /** Deeper terracotta — pressed states + hero / "journey" cards. */
  primaryDark: '#A54B31',
  /** Soft terracotta tint — selected rows, highlight cards. */
  primarySoft: '#F6E3D8',
  success: '#3F8F5B',
  successSoft: '#DEEBDD',
  warning: '#C77D34',
  warningSoft: '#F6E7CF',
  danger: '#C0492E',
  dangerSoft: '#F5DBD2',
  white: '#FFFFFF',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 999,
} as const;

export const fontSize = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 22,
  xxl: 28,
  display: 34,
  /** Oversized funnel headline ("Speak from day one."). */
  hero: 40,
} as const;

/** Map a 0-100 score to a semantic color (green good -> amber -> red). */
export function scoreColor(score: number): string {
  if (score >= 80) return colors.success;
  if (score >= 60) return colors.warning;
  return colors.danger;
}

export function scoreSoftColor(score: number): string {
  if (score >= 80) return colors.successSoft;
  if (score >= 60) return colors.warningSoft;
  return colors.dangerSoft;
}
