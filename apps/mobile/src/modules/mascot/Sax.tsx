import type { Mood } from './messages.ts';
import { MOOD_FILE, SAX_CANVAS, SAX_HEAD_VIEWBOX, saxLevel } from './sax-file.ts';
import { SAX_FILES } from './sax-files.ts';

const LABEL: Record<Mood, string> = {
  neutral: 'Sax, la mascotte',
  joy: 'Sax est content',
  thinking: 'Sax réfléchit',
  encourage: "Sax t'encourage",
  oops: 'Sax fait oups',
};

/**
 * Sax, the fox-cube. `level` 1 to 10 (head +5 % per level), `size` = height in px
 * (80 to 160 advised), width keeps the ratio. Once per screen, never during a question.
 */
export function Sax({
  mood = 'neutral',
  level = 1,
  size = 120,
  head,
}: {
  mood?: Mood;
  level?: number;
  size?: number;
  /** Only the head, in a size × size square (anonymous avatar). */
  head?: boolean;
}) {
  const File = SAX_FILES[MOOD_FILE[mood]]?.[saxLevel(level) - 1];
  if (!File) return null;
  return (
    <File
      {...(head ? { viewBox: SAX_HEAD_VIEWBOX } : {})}
      width={head ? size : (size * SAX_CANVAS.width) / SAX_CANVAS.height}
      height={size}
      accessibilityRole="image"
      accessibilityLabel={LABEL[mood]}
    />
  );
}
