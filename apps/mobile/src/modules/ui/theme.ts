// Design tokens, copied from docs/design/charte/tokens.json (the only source of colours,
// radii and shadows in the app). theme.test.ts fails if this file drifts from the JSON.
// Names are the token names in camelCase. Three colours only (bleu, or, violet), never red.
import type { TextStyle } from 'react-native';

/** Theme "jour" (the app is light only for now, see app.json). */
export const colors = {
  bleu: '#3366f0',
  bleuDeep: '#1f45b8',
  bleuSoft: '#e3ecff',
  bleuText: '#2a55d6',
  onBleu: '#ffffff',
  or: '#ffbf1f',
  orDeep: '#d99a00',
  orSoft: '#fff3cc',
  violet: '#a174ff',
  violetDeep: '#6d28d9',
  violetSoft: '#f0e8ff',
  fond: '#f6f7fb',
  surface: '#ffffff',
  surface2: '#eef0f6',
  trait: '#e3e6ef',
  grisTop: '#e4e4ea',
  grisSide: '#8e8e9a',
  ink: '#070a1a',
  inkMuted: '#565a6e',
  /** Alias: right answer = bleu. */
  success: '#3366f0',
  /** Alias: mistake = violet. */
  danger: '#a174ff',
} as const;

/** Theme "nuit", ready for later (not wired yet). */
export const nightColors = {
  ...colors,
  bleuSoft: '#1b2f66',
  bleuText: '#6f95ff',
  orSoft: '#3d3313',
  violetDeep: '#c4a6ff',
  violetSoft: '#2a1f4d',
  fond: '#070a1a',
  surface: '#11152b',
  surface2: '#1a1f3a',
  trait: '#2a3050',
  grisTop: '#c9c9d3',
  grisSide: '#6b6b78',
  ink: '#ffffff',
  inkMuted: '#a3a8c3',
} as const;

export type ColorToken = keyof typeof colors;

/** space-n = n × 4 px (space-1 4, space-2 8, space-4 16, space-6 24, space-10 40). */
export const spacing = (n: number) => n * 4;

export const radius = {
  xs: 8,
  sm: 14,
  md: 20,
  app: 28,
  /** Not a token: segments of bars are drawn as small cubes in the mock-ups (2 px). */
  segment: 2,
} as const;

/** CSS box-shadow strings (React Native 0.76+ supports `boxShadow`). */
export const shadows = {
  extrudeBleu: '0 4px 0 #1f45b8',
  extrudeSoft: '0 4px 0 #e3e6ef',
  extrudeOr: '0 4px 0 #d99a00',
  extrudeViolet: '0 4px 0 #6d28d9',
  haloOr: '0 0 32px rgba(255,191,31,0.6)',
} as const;

/** Thickness of every 3D element; pressed, it sinks by this much. */
export const EXTRUDE = 4;

/** Loaded font files (fonts.ts). Rubik titles, Inter text, JetBrains Mono numbers. */
export const fonts = {
  rubik700: 'Rubik_700Bold',
  rubik800: 'Rubik_800ExtraBold',
  inter500: 'Inter_500Medium',
  inter600: 'Inter_600SemiBold',
  inter700: 'Inter_700Bold',
  mono500: 'JetBrainsMono_500Medium',
  mono700: 'JetBrainsMono_700Bold',
} as const;

const style = (
  fontFamily: string,
  fontSize: number,
  lineHeight: number,
  letterSpacingEm = 0,
): TextStyle => ({
  fontFamily,
  fontSize,
  lineHeight: Math.round(fontSize * lineHeight),
  letterSpacing: fontSize * letterSpacingEm,
});

/**
 * Type scale of tokens.json. Mono "data" asks for weight 600, but the pack ships only
 * JetBrains Mono 500 and 700: 700 is what the mock-ups render, so we use it.
 */
export const type = {
  display: style(fonts.rubik800, 36, 1.05, -0.01),
  titre: style(fonts.rubik700, 22, 1.2, -0.01),
  question: style(fonts.rubik700, 22, 1.3, -0.01),
  corps: style(fonts.inter500, 16, 1.5),
  label: style(fonts.inter700, 16, 1.2),
  chiffre: style(fonts.mono700, 64, 1, -0.03),
  data: style(fonts.mono700, 14, 1.3),
  legende: style(fonts.mono500, 13, 1.35),
  /** Not a token: card and tile titles, between titre and label (mock-ups: 16 to 17 px). */
  sousTitre: style(fonts.rubik700, 17, 1.25, -0.01),
  /** Not a token: small tile titles (mock-up « Accueil »: Inter 700, 14 px). */
  labelPetit: style(fonts.inter700, 14, 1.2),
  /** Not a token: small mono details in tiles (mock-up « Accueil »: 11 px). */
  dataPetit: style(fonts.mono700, 11, 1.3),
  /** Not a token: fine print (disclaimers, tab labels). */
  petit: style(fonts.inter600, 12, 1.35),
} as const satisfies Record<string, TextStyle>;

export type TypeToken = keyof typeof type;

/** Fixed sizes used by layouts (not tokens, but named once here instead of in screens). */
export const sizes = {
  /** Smallest touch target (Apple HIG). */
  touch: 44,
  /** Height of buttons and answers. */
  control: 56,
  icon: 24,
  iconSmall: 16,
  /** Icon inside a chip. */
  iconChip: 14,
  /** Right / wrong mark in an answer. */
  iconMark: 20,
  avatar: 40,
  /** Medal cube in a grid. */
  medal: 48,
  avatarLarge: 96,
  /** Hairline under the tab bar and in lists. */
  hairline: 1,
  /** Border of cards and controls. */
  border: 2,
  /** Thin XP bar under the level chip. */
  xpBar: 4,
} as const;
