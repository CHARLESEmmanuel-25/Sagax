// Components of docs/design/charte/composants (Button, Answer, QuestionCard, Chip, SegmentBar,
// OopsPanel, Medal; Sax lives in the mascot module), plus layout helpers.
// Colours, radii and shadows come from theme.ts only.
import { useEffect, useRef, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Sax } from '../mascot/index.ts';
import MedalEarned from './assets/medaille-obtenue.svg';
import MedalLocked from './assets/medaille-verrouillee.svg';
import {
  EXTRUDE,
  colors,
  radius,
  shadows,
  spacing,
  type,
  type ColorToken,
  type TypeToken,
} from './theme.ts';

/** One animation per action, under 300 ms, cut when "Reduce motion" is on. */
async function motionAllowed() {
  return !(await AccessibilityInfo.isReduceMotionEnabled().catch(() => false));
}

// ---------- Layout and text ----------

export function Screen({
  children,
  tint = 'fond',
  tab,
}: {
  children: ReactNode;
  tint?: ColorToken;
  /** Inside the tabs: the tab bar already keeps clear of the home indicator. */
  tab?: boolean;
}) {
  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors[tint] }]}
      edges={tab ? ['top'] : ['top', 'bottom']}
    >
      {children}
    </SafeAreaView>
  );
}

/** Text in one of the type styles of the charter. */
export function Txt({
  v = 'corps',
  color = 'ink',
  align,
  children,
  style,
}: {
  v?: TypeToken;
  color?: ColorToken;
  align?: TextStyle['textAlign'];
  children: ReactNode;
  style?: StyleProp<TextStyle>;
}) {
  return (
    <Text style={[type[v], { color: colors[color] }, align && { textAlign: align }, style]}>
      {children}
    </Text>
  );
}

/** Card: surface, 2 px border, no blurred shadow. */
export const Card = ({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) => <View style={[styles.card, style]}>{children}</View>;

// ---------- Button ----------

const BUTTON = {
  primary: {
    bg: colors.bleu,
    text: colors.onBleu,
    border: colors.bleu,
    shadow: shadows.extrudeBleu,
  },
  secondary: {
    bg: colors.surface,
    text: colors.ink,
    border: colors.trait,
    shadow: shadows.extrudeSoft,
  },
  or: { bg: colors.or, text: colors.ink, border: colors.or, shadow: shadows.extrudeOr },
} as const;

/** Button to press down. `primary`: one per screen. `or`: rewards only. */
export function Button({
  variant = 'primary',
  block,
  disabled,
  onPress,
  children,
}: {
  variant?: keyof typeof BUTTON;
  block?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  children: string;
}) {
  const v = BUTTON[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: v.bg, borderColor: v.border, boxShadow: v.shadow },
        block && styles.block,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Txt v="label" style={{ color: v.text }}>
        {children}
      </Txt>
    </Pressable>
  );
}

// ---------- Answer ----------

export type AnswerState = 'idle' | 'selected' | 'correct' | 'wrong';

const ANSWER = {
  idle: { bg: colors.surface, border: colors.trait, text: colors.ink, shadow: shadows.extrudeSoft },
  selected: {
    bg: colors.bleuSoft,
    border: colors.bleu,
    text: colors.ink,
    shadow: shadows.extrudeSoft,
  },
  correct: {
    bg: colors.bleu,
    border: colors.bleu,
    text: colors.onBleu,
    shadow: shadows.extrudeBleu,
  },
  wrong: {
    bg: colors.violetSoft,
    border: colors.violet,
    text: colors.ink,
    shadow: shadows.extrudeViolet,
  },
} as const;

/** Numbered answer 1 to 4. Right/wrong never by colour only: mark and accessibility label. */
export function Answer({
  index,
  state = 'idle',
  disabled,
  onPress,
  children,
}: {
  index: 1 | 2 | 3 | 4;
  state?: AnswerState;
  disabled?: boolean;
  onPress?: () => void;
  children: string;
}) {
  const s = ANSWER[state];
  const shake = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (state !== 'wrong') return;
    void motionAllowed().then((ok) => {
      if (!ok) return;
      const to = (toValue: number) =>
        Animated.timing(shake, { toValue, duration: 60, useNativeDriver: true });
      Animated.sequence([to(6), to(-6), to(4), to(0)]).start();
    });
  }, [state, shake]);

  const mark = state === 'correct' ? '✓' : state === 'wrong' ? '✕' : '';
  const a11y = {
    idle: '',
    selected: ', sélectionnée',
    correct: ', bonne réponse',
    wrong: ', ta réponse, fausse',
  }[state];
  return (
    <Animated.View style={{ transform: [{ translateX: shake }] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${index}. ${children}${a11y}`}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.answer,
          { backgroundColor: s.bg, borderColor: s.border, boxShadow: s.shadow },
          pressed && styles.pressed,
        ]}
      >
        <View style={[styles.answerKey, { borderColor: s.text }]}>
          <Txt v="data" style={{ color: s.text }}>
            {index}
          </Txt>
        </View>
        <Txt v="label" style={[styles.grow, { color: s.text }]}>
          {children}
        </Txt>
        <Txt v="label" style={{ color: state === 'wrong' ? colors.violetDeep : s.text }}>
          {mark}
        </Txt>
      </Pressable>
    </Animated.View>
  );
}

// ---------- QuestionCard ----------

/** The question: category in blue mono, difficulty as 3 dots, statement in Rubik 22. */
export function QuestionCard({
  category,
  difficulty = 1,
  children,
}: {
  category: string;
  difficulty?: 1 | 2 | 3;
  children: ReactNode;
}) {
  return (
    <View style={[styles.card, styles.questionCard]}>
      <View style={styles.row}>
        <Txt v="data" color="bleuText" style={styles.grow}>
          {category.toUpperCase()}
        </Txt>
        <View style={styles.dots} accessible accessibilityLabel={`Difficulté ${difficulty} sur 3`}>
          {[1, 2, 3].map((d) => (
            <View
              key={d}
              style={[
                styles.dot,
                { backgroundColor: d <= difficulty ? colors.bleu : colors.surface2 },
              ]}
            />
          ))}
        </View>
      </View>
      <Txt v="question">{children}</Txt>
    </View>
  );
}

// ---------- Chip ----------

const CHIP = {
  neutral: { bg: colors.surface2, border: colors.surface2, text: colors.ink, shadow: undefined },
  or: { bg: colors.or, border: colors.or, text: colors.ink, shadow: shadows.extrudeOr },
  bleu: { bg: colors.bleuSoft, border: colors.bleuSoft, text: colors.bleuText, shadow: undefined },
  outline: { bg: colors.surface, border: colors.trait, text: colors.ink, shadow: undefined },
} as const;

/** Mono tag for data. `or`: what is earned (streak with icon="flame", XP). `bleu`: progress. */
export function Chip({
  tone = 'neutral',
  icon,
  children,
}: {
  tone?: keyof typeof CHIP;
  icon?: 'flame';
  children: ReactNode;
}) {
  const t = CHIP[tone];
  return (
    <View
      style={[styles.chip, { backgroundColor: t.bg, borderColor: t.border, boxShadow: t.shadow }]}
    >
      {icon === 'flame' && (
        <Svg width={14} height={14} viewBox="0 0 24 24" accessibilityElementsHidden>
          <Path
            d="M13 2c.5 3.5 5 5.5 5 11a6 6 0 0 1-12 0c0-3 1.5-4.5 3-6.5.3 2 1 3 2.3 3.7C11.8 7.5 12 5 13 2z"
            fill={t.text}
          />
        </Svg>
      )}
      <Txt v="data" style={{ color: t.text }}>
        {children}
      </Txt>
    </View>
  );
}

// ---------- SegmentBar ----------

/** Progress in segments, like cubes side by side, always with its value in mono. */
export function SegmentBar({
  value,
  total = 10,
  height = 10,
  tone = 'bleu',
  label,
}: {
  value: number;
  total?: number;
  height?: number;
  /** `or` only on a blue background (readiness in the countdown card). */
  tone?: 'bleu' | 'or';
  label?: string;
}) {
  const filled = tone === 'or' ? colors.or : colors.bleu;
  const empty = tone === 'or' ? colors.bleuDeep : colors.surface2;
  return (
    <View style={styles.row}>
      <View
        style={[styles.segments, styles.grow]}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: total, now: value }}
      >
        {Array.from({ length: total }, (_, i) => (
          <View
            key={i}
            style={[styles.segment, { height, backgroundColor: i < value ? filled : empty }]}
          />
        ))}
      </View>
      <Txt v="data" color={tone === 'or' ? 'onBleu' : 'ink'}>
        {label ?? `${value}/${total}`}
      </Txt>
    </View>
  );
}

// ---------- OopsPanel ----------

/** After a wrong answer: rises from the bottom. Sax "oups", the tip, +2 XP curiosity. */
export function OopsPanel({
  level = 1,
  title = 'Oups ! Même les renards se trompent.',
  answer,
  xp = 2,
  cta = 'Continuer',
  onContinue,
  children,
}: {
  level?: number;
  title?: string;
  answer: string;
  xp?: number;
  cta?: string;
  onContinue?: () => void;
  /** The method, in one line (or <Blurred /> for an anonymous player). */
  children: ReactNode;
}) {
  const rise = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    void motionAllowed().then((ok) => {
      if (!ok) return rise.setValue(0);
      rise.setValue(1);
      Animated.timing(rise, { toValue: 0, duration: 250, useNativeDriver: true }).start();
    });
  }, [rise]);
  const translateY = rise.interpolate({ inputRange: [0, 1], outputRange: [0, 300] });
  return (
    <Animated.View style={[styles.oops, { transform: [{ translateY }] }]}>
      <View style={styles.row}>
        <Sax mood="oops" level={level} size={88} />
        <Txt v="titre" style={styles.grow}>
          {title}
        </Txt>
      </View>
      <Card style={styles.gap2}>
        <Txt v="data" color="violetDeep">
          L'ASTUCE
        </Txt>
        <Txt v="label">{answer}</Txt>
        {children}
      </Card>
      <Chip tone="or">{`+${xp} XP curiosité`}</Chip>
      <Button block onPress={onContinue}>
        {cta}
      </Button>
    </Animated.View>
  );
}

// ---------- Medal ----------

/** Medal: gold cube on an or-soft card, or a dotted grey cube while locked. */
export function Medal({
  title,
  description,
  locked,
}: {
  title: string;
  description: string;
  locked?: boolean;
}) {
  const Cube = locked ? MedalLocked : MedalEarned;
  return (
    <View
      style={[
        styles.card,
        styles.row,
        !locked && { backgroundColor: colors.orSoft, borderColor: colors.or },
      ]}
      accessible
      accessibilityLabel={`${title}${locked ? ', à obtenir' : ', obtenue'}. ${description}`}
    >
      <Cube width={48} height={48} />
      <View style={[styles.grow, styles.gap1]}>
        <Txt v="label">{title}</Txt>
        <Txt v="legende" color="inkMuted">
          {description}
        </Txt>
      </View>
    </View>
  );
}

// ---------- Blurred ----------

/** Text the player cannot read yet (explanations without an account). The real text is never passed. */
export function Blurred({ lines = 2 }: { lines?: number }) {
  return (
    <View accessible accessibilityLabel="Explication réservée aux inscrits" style={styles.gap1}>
      {Array.from({ length: lines }, (_, i) => (
        <View key={i} style={[styles.blurLine, { width: i === lines - 1 ? '60%' : '100%' }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: spacing(4) },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing(2) },
  grow: { flex: 1 },
  gap1: { gap: spacing(1) },
  gap2: { gap: spacing(2) },
  block: { alignSelf: 'stretch' },
  pressed: { transform: [{ translateY: EXTRUDE }], boxShadow: 'none' },
  disabled: { opacity: 0.4 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.trait,
    padding: spacing(4),
  },
  questionCard: { padding: spacing(6), gap: spacing(4), boxShadow: shadows.extrudeSoft },
  button: {
    minHeight: 56,
    borderRadius: radius.sm,
    borderWidth: 2,
    paddingHorizontal: spacing(6),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: EXTRUDE,
  },
  answer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing(4),
    minHeight: 56,
    borderWidth: 2,
    borderRadius: radius.sm,
    padding: spacing(4),
    marginBottom: EXTRUDE,
  },
  answerKey: {
    width: 28,
    height: 28,
    borderRadius: radius.xs,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: { flexDirection: 'row', gap: spacing(1) },
  dot: { width: 8, height: 8, borderRadius: radius.xs },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing(1),
    alignSelf: 'flex-start',
    borderRadius: radius.xs,
    borderWidth: 2,
    paddingHorizontal: spacing(2),
    paddingVertical: spacing(1),
  },
  segments: { flexDirection: 'row', gap: spacing(1) },
  segment: { flex: 1, borderRadius: radius.xs },
  oops: {
    backgroundColor: colors.violetSoft,
    borderColor: colors.violet,
    borderWidth: 2,
    borderRadius: radius.md,
    padding: spacing(4),
    gap: spacing(4),
  },
  blurLine: { height: 12, borderRadius: radius.xs, backgroundColor: colors.surface2 },
});
