import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts, radius, spacing } from './theme.ts';

export function Screen({
  children,
  tint = colors.background,
}: {
  children: ReactNode;
  tint?: string;
}) {
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: tint }]} edges={['top', 'bottom']}>
      {children}
    </SafeAreaView>
  );
}

export const Title = ({ children, size = 28 }: { children: ReactNode; size?: number }) => (
  <Text style={[styles.title, { fontSize: size, lineHeight: size * 1.2 }]}>{children}</Text>
);
export const Body = ({
  children,
  muted,
  bold,
}: {
  children: ReactNode;
  muted?: boolean;
  bold?: boolean;
}) => (
  <Text
    style={[styles.body, muted && { color: colors.muted }, bold && { fontFamily: fonts.textBold }]}
  >
    {children}
  </Text>
);
export const Label = ({
  children,
  color = colors.blue,
}: {
  children: ReactNode;
  color?: string;
}) => <Text style={[styles.label, { color }]}>{children}</Text>;
export const Mono = ({
  children,
  size = 14,
  color = colors.ink,
}: {
  children: ReactNode;
  size?: number;
  color?: string;
}) => <Text style={{ fontFamily: fonts.monoBold, fontSize: size, color }}>{children}</Text>;

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  disabled?: boolean;
};
export function Button({ label, onPress, variant = 'primary', disabled }: ButtonProps) {
  const v = BUTTONS[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        v.box,
        pressed && { transform: [{ translateY: 2 }] },
        disabled && { opacity: 0.4 },
      ]}
    >
      <Text style={[styles.buttonText, v.text]}>{label}</Text>
    </Pressable>
  );
}
const BUTTONS = {
  primary: {
    box: { backgroundColor: colors.blue, borderBottomColor: colors.blueDark },
    text: { color: colors.surface },
  },
  secondary: {
    box: {
      backgroundColor: colors.surface,
      borderColor: colors.line,
      borderWidth: 2,
      borderBottomColor: colors.line,
    },
    text: { color: colors.ink },
  },
  ghost: {
    box: { backgroundColor: 'transparent', borderBottomWidth: 0 },
    text: { color: colors.ink },
  },
} as const;

export const Card = ({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) => <View style={[styles.card, style]}>{children}</View>;

export function Chip({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'neutral' | 'gold' | 'blue';
}) {
  const t = {
    neutral: [colors.line, colors.ink],
    gold: [colors.gold, colors.ink],
    blue: [colors.blue, colors.surface],
  }[tone];
  return (
    <View style={[styles.chip, { backgroundColor: t[0] }]}>
      <Text style={[styles.chipText, { color: t[1] }]}>{label}</Text>
    </View>
  );
}

/** Segmented bar (progress, category %, level). */
export function Segments({
  total,
  filled,
  color = colors.blue,
}: {
  total: number;
  filled: number;
  color?: string;
}) {
  return (
    <View
      style={styles.segments}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: total, now: filled }}
    >
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={[styles.segment, { backgroundColor: i < filled ? color : colors.line }]}
        />
      ))}
    </View>
  );
}

export type ChoiceState = 'idle' | 'selected' | 'right' | 'wrong';

/** Answer 1 to 4: right/wrong never by colour only (mark ✓ / ✕ and accessibility label). */
export function Choice({
  index,
  label,
  state,
  onPress,
  disabled,
}: {
  index: number;
  label: string;
  state: ChoiceState;
  onPress: () => void;
  disabled?: boolean;
}) {
  const s = CHOICES[state];
  const mark = state === 'right' ? '✓' : state === 'wrong' ? '✕' : '';
  const a11y =
    state === 'right'
      ? 'bonne réponse'
      : state === 'wrong'
        ? 'ta réponse, fausse'
        : state === 'selected'
          ? 'sélectionnée'
          : '';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${index + 1}. ${label}${a11y ? `, ${a11y}` : ''}`}
      disabled={disabled}
      onPress={onPress}
      style={[styles.choice, { backgroundColor: s.bg, borderColor: s.border }]}
    >
      <View style={[styles.choiceKey, { borderColor: s.text }]}>
        <Text style={[styles.choiceKeyText, { color: s.text }]}>{index + 1}</Text>
      </View>
      <Text style={[styles.choiceText, { color: s.text }]}>{label}</Text>
      <Text style={[styles.choiceMark, { color: s.text }]}>{mark}</Text>
    </Pressable>
  );
}
const CHOICES = {
  idle: { bg: colors.surface, border: colors.line, text: colors.ink },
  selected: { bg: colors.blueSoft, border: colors.blue, text: colors.ink },
  right: { bg: colors.blue, border: colors.blueDark, text: colors.surface },
  wrong: { bg: colors.violetSoft, border: colors.violet, text: colors.ink },
} as const;

/** Text the player cannot read yet (explanations without an account). The real text is never passed. */
export function Blurred({ lines = 2 }: { lines?: number }) {
  return (
    <View accessible accessibilityLabel="Explication réservée aux inscrits" style={{ gap: 6 }}>
      {Array.from({ length: lines }, (_, i) => (
        <View key={i} style={[styles.blurLine, { width: i === lines - 1 ? '60%' : '100%' }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: spacing(5) },
  title: { fontFamily: fonts.title, color: colors.ink },
  body: { fontFamily: fonts.text, fontSize: 16, lineHeight: 22, color: colors.ink },
  label: { fontFamily: fonts.monoBold, fontSize: 13, letterSpacing: 1, textTransform: 'uppercase' },
  button: {
    borderRadius: radius,
    paddingVertical: spacing(4),
    alignItems: 'center',
    borderBottomWidth: 4,
  },
  buttonText: { fontFamily: fonts.heading, fontSize: 17 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius + 4,
    padding: spacing(5),
    borderWidth: 2,
    borderColor: colors.line,
  },
  chip: {
    borderRadius: 10,
    paddingHorizontal: spacing(3),
    paddingVertical: spacing(1.5),
    alignSelf: 'flex-start',
  },
  chipText: { fontFamily: fonts.monoBold, fontSize: 13 },
  segments: { flexDirection: 'row', gap: 4 },
  segment: { flex: 1, height: 10, borderRadius: 3 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing(3),
    borderWidth: 2,
    borderBottomWidth: 4,
    borderRadius: radius,
    padding: spacing(4),
  },
  choiceKey: {
    width: 26,
    height: 26,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceKeyText: { fontFamily: fonts.monoBold, fontSize: 13 },
  choiceText: { flex: 1, fontFamily: fonts.heading, fontSize: 18 },
  choiceMark: { fontFamily: fonts.heading, fontSize: 18 },
  blurLine: { height: 12, borderRadius: 6, backgroundColor: colors.line },
});
