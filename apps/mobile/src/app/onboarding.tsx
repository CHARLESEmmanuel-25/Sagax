import type { TestType } from '@sagax/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Button,
  EXTRUDE,
  Screen,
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

/** Bienvenue (no back), then Objectif (?step=goal, pushed: back arrow and iOS swipe). */
export default function Onboarding() {
  const { api, tracer } = useServices();
  const step = useLocalSearchParams<{ step?: string }>().step === 'goal' ? 'goal' : 'welcome';
  const [testType, setTestType] = useState<TestType | null>(null);

  async function goToPlacement() {
    if (testType)
      await api.setTestDate({ date: null, testType }).catch((e: unknown) => tracer.error(e));
    router.push('/session/placement');
  }

  if (step === 'welcome') {
    return (
      <Screen>
        <View style={styles.welcome}>
          <Txt v="data" color="bleu">
            Sagax
          </Txt>
          <Txt v="display">Monte d’un niveau chaque jour.</Txt>
          <Txt color="inkMuted">
            Entraîne-toi aux tests d’aptitude des recruteurs : logique, verbal, calcul, déduction. 3
            minutes par jour.
          </Txt>
        </View>
        <View style={styles.footer}>
          <Button
            onPress={() => router.push({ pathname: '/onboarding', params: { step: 'goal' } })}
          >
            Commencer
          </Button>
          <Text style={styles.small}>
            Score d’entraînement indicatif : ce n’est pas un test de QI officiel.
          </Text>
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
  welcome: { flex: 1, justifyContent: 'center', gap: spacing(4) },
  top: { flex: 1, gap: spacing(3), paddingTop: spacing(4) },
  footer: { gap: spacing(3), paddingBottom: spacing(4) },
  small: { ...type.petit, color: colors.inkMuted, textAlign: 'center' },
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
