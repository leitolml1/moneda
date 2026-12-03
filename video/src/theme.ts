export const THEME = {
  canvas: '#080B12',
  sidebar: '#0B0F17',
  surface: '#111722',
  surfaceElevated: '#151D2A',
  border: '#202B3A',
  text: '#F1F5F9',
  textSecondary: '#8B98AA',
  textMuted: '#64748B',
  primary: '#3B82F6',
  primaryTint: '#001A42',
  ai: '#8B5CF6',
  aiTint: '#23005C',
  positive: '#16C784',
  positiveTint: '#0A291E',
  negative: '#EA3943',
  negativeTint: '#2B0E14',
  warning: '#F5A623',
} as const;

export const ACCENT_BY_KIND: Record<string, string> = {
  intro: THEME.primary,
  overview: THEME.primary,
  scanner: THEME.primary,
  opportunities: THEME.positive,
  chart: THEME.primary,
  analyst: THEME.ai,
  trading: THEME.warning,
  notifications: THEME.warning,
  performance: THEME.positive,
  close: THEME.ai,
};

export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
