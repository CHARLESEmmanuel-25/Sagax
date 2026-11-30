// Brand chart (README): three colours only, plus neutrals. Never red.
export const colors = {
  blue: '#3366f0', // action, progress, right answer
  gold: '#ffbf1f', // rewards, streak, Sax
  violet: '#a174ff', // mistakes (never red)
  ink: '#0f1222',
  muted: '#5b6070',
  line: '#e3e6ee',
  background: '#f5f6fa',
  surface: '#ffffff',
} as const;

export const spacing = (n: number) => n * 4;
