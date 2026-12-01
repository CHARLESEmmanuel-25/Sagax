// Navigation pieces shared by the screens: round icon button, top bar with back or close,
// player avatar, and the loading / error states with Sax.
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Sax } from '../mascot/index.ts';
import { Button, Screen, Txt } from './components.tsx';
import { Icon, type IconName } from './icons.tsx';
import { EXTRUDE, colors, radius, sizes, spacing, type } from './theme.ts';

export function IconButton({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={spacing(2)}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
    >
      <Icon name={icon} />
    </Pressable>
  );
}

/** Back to the previous screen, or to the home when the stack is empty (deep link). */
export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'));

/** Home with nothing to go back to (end of a session, end of onboarding). */
export function goHome() {
  if (router.canDismiss()) router.dismissAll();
  router.replace('/home');
}

/** Top of a stacked screen: back arrow (or a close cross), optional title, optional right part. */
export function TopBar({
  title,
  close,
  onPress = goBack,
  right,
}: {
  title?: string;
  close?: boolean;
  onPress?: () => void;
  right?: ReactNode;
}) {
  return (
    <View style={styles.topBar}>
      <IconButton
        icon={close ? 'close' : 'back'}
        label={close ? 'Fermer' : 'Retour'}
        onPress={onPress}
      />
      <Txt v="sousTitre" align="center" style={styles.grow}>
        {title ?? ''}
      </Txt>
      <View style={styles.side}>{right}</View>
    </View>
  );
}

/** The player's face: a blue cube with the initial, or Sax's head for an anonymous player. */
export function Avatar({ name, size = sizes.avatar }: { name?: string | null; size?: number }) {
  const initial = name?.trim().charAt(0).toUpperCase();
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={name ? `Avatar de ${name}` : 'Avatar, joueur anonyme'}
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          backgroundColor: initial ? colors.bleu : colors.bleuSoft,
          borderBottomColor: initial ? colors.bleuDeep : colors.trait,
        },
      ]}
    >
      {initial ? (
        <Text style={[type.display, { color: colors.onBleu, fontSize: size / 2 }]}>{initial}</Text>
      ) : (
        <Sax head size={size * 0.9} />
      )}
    </View>
  );
}

/** Waiting for the back: Sax thinks. */
export function Loading({ text }: { text?: string }) {
  return (
    <Screen>
      <View style={styles.center}>
        <Sax mood="thinking" size={120} />
        <ActivityIndicator color={colors.bleu} />
        {text ? (
          <Txt color="inkMuted" align="center">
            {text}
          </Txt>
        ) : null}
      </View>
    </Screen>
  );
}

/** Something failed: Sax « oups » and one way out. */
export function Problem({
  title,
  text,
  action = 'Réessayer',
  onPress,
  secondary,
}: {
  title: string;
  text?: string;
  action?: string;
  onPress: () => void;
  /** A second way out, e.g. back to the home screen. */
  secondary?: { label: string; onPress: () => void };
}) {
  return (
    <Screen>
      <View style={styles.center}>
        <Sax mood="oops" size={140} />
        <Txt v="titre" align="center">
          {title}
        </Txt>
        {text ? (
          <Txt color="inkMuted" align="center">
            {text}
          </Txt>
        ) : null}
        <View style={styles.action}>
          <Button block onPress={onPress}>
            {action}
          </Button>
          {secondary && (
            <Button block variant="secondary" onPress={secondary.onPress}>
              {secondary.label}
            </Button>
          )}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  iconButton: {
    width: sizes.touch,
    height: sizes.touch,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { backgroundColor: colors.surface2 },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingTop: spacing(2) },
  grow: { flex: 1 },
  side: { minWidth: sizes.touch, alignItems: 'flex-end' },
  avatar: {
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderBottomWidth: EXTRUDE,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing(4) },
  action: { alignSelf: 'stretch', marginTop: spacing(2), gap: spacing(3) },
});
