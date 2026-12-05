/** Design tokens (canvas "Chord app: design concepts", v2 song screen). */
export const colors = {
  bg: '#0B0B0F',
  surface: '#15151C',
  surfaceRaised: '#1D1D27',
  border: '#2A2A36',
  text: '#F4F4F7',
  textMuted: '#9898AB',
  waveIdle: '#4A4A5C',
  accent: '#FFB547',
  accentText: '#1C1300',
} as const;

/** Manrope, loaded in the root layout. Use these instead of fontWeight. */
export const fonts = {
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extrabold: 'Manrope_800ExtraBold',
} as const;

export const space = (n: number) => n * 4;

export const radius = { sm: 8, md: 14, lg: 22 } as const;
