// Brand chart (README): three colours only, plus neutrals. Never red.
export const colors = {
  blue: '#3366f0', // action, progress, right answer
  blueDark: '#2449b8',
  blueSoft: '#e6ecfd',
  gold: '#ffbf1f', // rewards, streak, Sax
  goldDark: '#d99a00',
  goldSoft: '#fff4d1',
  violet: '#a174ff', // mistakes (never red)
  violetSoft: '#f1eaff',
  ink: '#0f1222',
  muted: '#5b6070',
  line: '#e3e6ee',
  background: '#f5f6fa',
  surface: '#ffffff',
} as const;

export const fonts = {
  title: 'Rubik_800ExtraBold',
  heading: 'Rubik_700Bold',
  text: 'Inter_400Regular',
  textBold: 'Inter_600SemiBold',
  mono: 'JetBrainsMono_500Medium',
  monoBold: 'JetBrainsMono_700Bold',
} as const;

export const spacing = (n: number) => n * 4;
export const radius = 16;
