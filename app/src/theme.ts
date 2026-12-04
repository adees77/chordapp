/** Temporary tokens until the design phase (PLAN.md, stage 2.5) picks the final style. */
export const colors = {
  bg: '#0B0B10',
  surface: '#16161F',
  surfaceRaised: '#1F1F2B',
  border: '#2A2A38',
  text: '#F4F4F8',
  textMuted: '#8C8CA1',
  accent: '#FFB547',
  accentText: '#1A1203',
} as const;

export const space = (n: number) => n * 4;

export const radius = { sm: 8, md: 14, lg: 22 } as const;
