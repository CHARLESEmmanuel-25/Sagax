// Animations of the reward (react-native-reanimated). Every one of them respects
// « Réduire les animations »: reanimated skips to the end (ReduceMotion.System), and the
// JS-driven ones (count-up, cube rain) check useReducedMotion() themselves.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Txt } from './components.tsx';
import { countSchedule } from './count.ts';
import { colors, radius, sizes, spacing, type ColorToken } from './theme.ts';

/** « +10 XP » that rises and fades out. A new `id` plays it again. */
export function XpFloat({ id, xp }: { id: number; xp: number }) {
  const rise = useSharedValue(0);
  useEffect(() => {
    if (!id) return;
    rise.value = 0;
    rise.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) });
  }, [id, rise]);
  const style = useAnimatedStyle(() => ({
    opacity: rise.value === 0 ? 0 : 1 - rise.value,
    transform: [{ translateY: -spacing(10) * rise.value }],
  }));
  if (!id || xp <= 0) return null;
  return (
    <Animated.View pointerEvents="none" style={[styles.float, style]}>
      <Txt v="data" color="orDeep">{`+${xp} XP`}</Txt>
    </Animated.View>
  );
}

/** Shakes its content when `trigger` changes (a mistake), like the answer cards. */
export function Shake({ trigger, children }: { trigger: number; children: ReactNode }) {
  const x = useSharedValue(0);
  useEffect(() => {
    if (!trigger) return;
    const step = (to: number) => withTiming(to, { duration: 60 });
    x.value = withSequence(step(8), step(-8), step(5), step(-3), step(0));
  }, [trigger, x]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** Sax changes mood with a little pop; with joy he jumps. `jump` changes → one more jump. */
export function Lively({
  mood,
  jump = 0,
  children,
}: {
  mood: string;
  jump?: number;
  children: ReactNode;
}) {
  const scale = useSharedValue(1);
  const y = useSharedValue(0);
  useEffect(() => {
    scale.value = withSequence(
      withTiming(0.9, { duration: 90 }),
      withSpring(1, { damping: 6, stiffness: 220 }),
    );
    if (mood === 'joy' || jump) {
      y.value = withSequence(
        withTiming(-spacing(5), { duration: 160, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 220, easing: Easing.bounce }),
      );
    }
  }, [mood, jump, scale, y]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }, { scale: scale.value }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** A bar that fills from `from` to `to` (0 to 1), after `delay` ms. */
export function FillBar({ from, to, delay = 0 }: { from: number; to: number; delay?: number }) {
  const progress = useSharedValue(from);
  useEffect(() => {
    progress.value = from;
    progress.value = withDelay(
      delay,
      withTiming(to, { duration: 900, easing: Easing.out(Easing.cubic) }),
    );
  }, [from, to, delay, progress]);
  const style = useAnimatedStyle(() => ({ width: `${Math.round(progress.value * 100)}%` }));
  return (
    <View
      style={styles.track}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(to * 100) }}
    >
      <Animated.View style={[styles.fill, style]} />
    </View>
  );
}

/**
 * Counts from 0 to `target`, faster and faster; `onStep(progress)` at each step, `onDone` at
 * the end. Shows the final value at once when reduce motion is on.
 */
export function useCountUp(
  target: number,
  {
    totalMs = 1600,
    onStep,
    onDone,
  }: { totalMs?: number; onStep?: (p: number) => void; onDone?: () => void } = {},
) {
  const reduced = useReducedMotion();
  const [value, setValue] = useState(reduced ? target : 0);
  const callbacks = useRef({ onStep, onDone });
  callbacks.current = { onStep, onDone };
  useEffect(() => {
    if (reduced || target <= 0) {
      setValue(target);
      callbacks.current.onDone?.();
      return;
    }
    setValue(0);
    const timers = countSchedule(target, totalMs).map((at, i) =>
      setTimeout(() => {
        setValue(i + 1);
        callbacks.current.onStep?.((i + 1) / target);
        if (i + 1 === target) callbacks.current.onDone?.();
      }, at),
    );
    return () => timers.forEach(clearTimeout);
  }, [target, totalMs, reduced]);
  return value;
}

const RAIN_COLORS: ColorToken[] = ['bleu', 'or', 'violet'];

/** Rain of cubes over the screen (new level or medal). Nothing when reduce motion is on. */
export function CubeRain({ active, count = 24 }: { active: boolean; count?: number }) {
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const [cubes] = useState(() =>
    Array.from({ length: count }, (_, i) => ({
      x: Math.random(),
      delay: Math.random() * 600,
      color: RAIN_COLORS[i % RAIN_COLORS.length] ?? 'bleu',
      size: spacing(2 + Math.floor(Math.random() * 3)),
      spin: Math.random() > 0.5 ? 1 : -1,
    })),
  );
  if (!active || reduced) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {cubes.map((c, i) => (
        <FallingCube key={i} {...c} left={c.x * (width - c.size)} fall={height} />
      ))}
    </View>
  );
}

function FallingCube({
  left,
  fall,
  delay,
  color,
  size,
  spin,
}: {
  left: number;
  fall: number;
  delay: number;
  color: ColorToken;
  size: number;
  spin: number;
}) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(delay, withTiming(1, { duration: 1800, easing: Easing.in(Easing.quad) }));
  }, [delay, t]);
  const style = useAnimatedStyle(() => ({
    opacity: t.value === 0 ? 0 : 1 - t.value * 0.3,
    transform: [
      { translateY: -size + (fall + size) * t.value },
      { rotate: `${spin * 360 * t.value}deg` },
    ],
  }));
  return (
    <Animated.View
      style={[
        styles.cube,
        { left, width: size, height: size, backgroundColor: colors[color] },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  float: { position: 'absolute', alignSelf: 'center', top: 0 },
  track: {
    height: sizes.xpBar * 2.5,
    borderRadius: radius.segment,
    backgroundColor: colors.surface2,
    borderColor: colors.trait,
    borderWidth: sizes.hairline,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: colors.bleu },
  cube: { position: 'absolute', top: 0, borderRadius: radius.segment },
});
