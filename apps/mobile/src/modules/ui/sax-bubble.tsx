// Sax with a speech bubble: the line comes from sax.say (mascot module), never typed in a screen.
import { StyleSheet, View } from 'react-native';
import { Sax, type Mood } from '../mascot/index.ts';
import { Txt } from './components.tsx';
import { Lively } from './motion.tsx';
import { colors, radius, sizes, spacing } from './theme.ts';

export function SaxBubble({
  text,
  mood = 'neutral',
  level = 1,
  size = 72,
  tone = 'surface',
}: {
  text?: string | null;
  mood?: Mood;
  level?: number;
  size?: number;
  /** `onBleu`: inside a blue card. */
  tone?: 'surface' | 'onBleu';
}) {
  return (
    <View style={styles.row}>
      <Lively mood={mood}>
        <Sax mood={mood} level={level} size={size} />
      </Lively>
      {text ? (
        <View
          accessibilityLiveRegion="polite"
          style={[styles.bubble, tone === 'onBleu' && { borderColor: colors.surface }]}
        >
          <Txt v="corps">{text}</Txt>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing(2) },
  bubble: {
    flexShrink: 1,
    backgroundColor: colors.surface,
    borderColor: colors.trait,
    borderWidth: sizes.border,
    borderRadius: radius.md,
    borderBottomLeftRadius: radius.xs,
    paddingHorizontal: spacing(3),
    paddingVertical: spacing(2),
  },
});
