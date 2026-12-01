import type { TestType } from '@sagax/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Sax } from '../modules/mascot/index.ts';
import { errors } from '../modules/errors/index.ts';
import {
  Button,
  Chip,
  EXTRUDE,
  Screen,
  StairsWelcome,
  TopBar,
  Txt,
  colors,
  radius,
  sizes,
  spacing,
  type,
} from '../modules/ui/index.ts';
import { useServices } from '../services-context.tsx';

const TEST_TYPES: { type: TestType; title: string; detail: string }[] = [
  { type: 'company', title: 'Test en entreprise', detail: 'SHL, logique, numérique, verbal' },
  { type: 'public_exam', title: 'Concours public', detail: 'Armée, police, SNCF, RATP' },
  { type: 'none', title: 'Je m’entraîne sans test prévu', detail: 'Pour garder le niveau' },
];

/** escalier-bienvenue.svg is 390 × 330; Sax stands on the 2nd column (x 128–180, top at y 170). */
const STAIRS = { width: 390, height: 330, saxHeight: 170, saxLeft: 101, saxTop: 13 } as const;

function WelcomeStairs() {
  const k = useWindowDimensions().width / STAIRS.width;
  return (
    <View style={{ height: STAIRS.height * k }}>
      <StairsWelcome width={STAIRS.width * k} height={STAIRS.height * k} />
      <View style={[styles.saxOnStairs, { left: STAIRS.saxLeft * k, top: STAIRS.saxTop * k }]}>
        <Sax mood="joy" size={STAIRS.saxHeight * k} />
      </View>
    </View>
  );
}

/** Bienvenue (no back), then Objectif (?step=goal, pushed: back arrow and iOS swipe). */
export default function Onboarding() {
  const { api } = useServices();
  const step = useLocalSearchParams<{ step?: string }>().step === 'goal' ? 'goal' : 'welcome';
  const [testType, setTestType] = useState<TestType | null>(null);

  async function goToPlacement() {
    if (testType)
      await api
        .setTestDate({ date: null, testType })
        .catch((e: unknown) => errors.capture(e, { screen: 'onboarding' }));
    router.push('/session/placement');
  }

  if (step === 'welcome') {
    return (
      <Screen>
        <View style={styles.welcome}>
          <View style={styles.header}>
            <Txt v="titre">Sagax</Txt>
            <Chip>FR</Chip>
          </View>
          <View style={styles.stairsArea}>
            <WelcomeStairs />
          </View>
          <Txt v="display">Monte d’un niveau chaque jour.</Txt>
          <Txt color="inkMuted">
            Entraîne-toi aux tests d’aptitude des recruteurs : logique, verbal, calcul, déduction. 3
            minutes par jour.
          </Txt>
          <Button
            onPress={() => router.push({ pathname: '/onboarding', params: { step: 'goal' } })}
          >
            Commencer
          </Button>
          <Txt v="legende" color="inkMuted">
            Score d’entraînement indicatif : ce n’est pas un test de QI officiel.
          </Txt>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <TopBar />
      <View style={styles.top}>
        <Txt v="data" color="inkMuted">
          1/3
        </Txt>
        <Txt v="display">Quel test prépares-tu ?</Txt>
        {TEST_TYPES.map((t) => (
          <Pressable
            key={t.type}
            accessibilityRole="radio"
            accessibilityState={{ selected: testType === t.type }}
            onPress={() => setTestType(t.type)}
            style={[styles.option, testType === t.type && styles.optionSelected]}
          >
            <Text style={styles.optionTitle}>{t.title}</Text>
            <Text style={styles.optionDetail}>{t.detail}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.footer}>
        <Button onPress={goToPlacement} disabled={!testType}>
          Continuer
        </Button>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  welcome: { flex: 1, gap: spacing(4), paddingTop: spacing(2), paddingBottom: spacing(3) },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: spacing(8),
  },
  stairsArea: { flex: 1, justifyContent: 'center', marginHorizontal: -spacing(4) },
  saxOnStairs: { position: 'absolute' },
  top: { flex: 1, gap: spacing(3), paddingTop: spacing(4) },
  footer: { gap: spacing(3), paddingBottom: spacing(4) },
  option: {
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    borderWidth: sizes.border,
    borderBottomWidth: EXTRUDE,
    borderColor: colors.trait,
    padding: spacing(4),
    gap: spacing(0.5),
  },
  optionSelected: { borderColor: colors.bleu, backgroundColor: colors.bleuSoft },
  optionTitle: { ...type.sousTitre, color: colors.ink },
  optionDetail: { ...type.corps, color: colors.inkMuted },
});
