import type { Mood } from './messages.ts';

/** File names of docs/design/illustrations/sax (sax-<mood>-n<level>.svg). */
export const MOOD_FILE = {
  neutral: 'neutre',
  joy: 'joie',
  thinking: 'pense',
  encourage: 'encourage',
  oops: 'oups',
} as const satisfies Record<Mood, string>;

/** All 50 files share one canvas, so Sax never moves when his head grows. */
export const SAX_CANVAS = { width: 159, height: 206 } as const;

/** Square around the level-1 head (ears included), to crop it for the avatar. */
export const SAX_HEAD_VIEWBOX = '30 44 100 100';

/** Level from the back, clamped to the 10 drawn levels (beyond 10 we keep n10). */
export const saxLevel = (level: number) => Math.min(10, Math.max(1, Math.round(level) || 1));

export const saxFile = (mood: Mood, level: number) =>
  `sax-${MOOD_FILE[mood]}-n${String(saxLevel(level)).padStart(2, '0')}.svg`;
