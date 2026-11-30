import type { TestType } from '@sagax/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Body,
  Button,
  Mono,
  Screen,
  Title,
  colors,
  fonts,
  radius,
  spacing,
} from '../modules/ui/index.ts';
import { useServices } from '../services-context.tsx';

const TEST_TYPES: { type: TestType; title: string; detail: string }[] = [
  { type: 'company', title: 'Test en entreprise', detail: 'SHL, logique, numérique, verbal' },
  { type: 'public_exam', title: 'Concours public', detail: 'Armée, police, SNCF, RATP' },
  { type: 'none', title: 'Je m’entraîne sans test prévu', detail: 'Pour garder le niveau' },
];

export default function Onboarding() {
  const { api, tracer } = useServices();
  const [step, setStep] = useState<'welcome' | 'type'>('welcome');
  const [type, setType] = useState<TestType | null>(null);

  async function goToPlacement() {
    if (type)
      await api.setTestDate({ date: null, testType: type }).catch((e: unknown) => tracer.error(e));
    router.replace('/session/placement');
  }

  if (step === 'welcome') {
    return (
      <Screen>
        <View style={styles.welcome}>
          <Mono size={16} color={colors.blue}>
            Sagax
          </Mono>
          <Title size={40}>Monte d’un niveau chaque jour.</Title>
          <Body muted>
            Entraîne-toi aux tests d’aptitude des recruteurs : logique, verbal, calcul, déduction. 3
            minutes par jour.
          </Body>
        </View>
        <View style={styles.footer}>
          <Button label="Commencer" onPress={() => setStep('type')} />
          <Text style={styles.small}>
            Score d’entraînement indicatif : ce n’est pas un test de QI officiel.
          </Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.top}>
        <Mono color={colors.muted}>1/3</Mono>
        <Title>Quel test prépares-tu ?</Title>
        {TEST_TYPES.map((t) => (
          <Pressable
            key={t.type}
            accessibilityRole="radio"
            accessibilityState={{ selected: type === t.type }}
            onPress={() => setType(t.type)}
            style={[styles.option, type === t.type && styles.optionSelected]}
          >
            <Text style={styles.optionTitle}>{t.title}</Text>
            <Text style={styles.optionDetail}>{t.detail}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.footer}>
        <Button label="Continuer" onPress={goToPlacement} disabled={!type} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  welcome: { flex: 1, justifyContent: 'center', gap: spacing(4) },
  top: { flex: 1, gap: spacing(3), paddingTop: spacing(6) },
  footer: { gap: spacing(3), paddingBottom: spacing(4) },
  small: { fontFamily: fonts.text, fontSize: 12, color: colors.muted, textAlign: 'center' },
  option: {
    backgroundColor: colors.surface,
    borderRadius: radius,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.line,
    padding: spacing(4),
    gap: 2,
  },
  optionSelected: { borderColor: colors.blue, backgroundColor: colors.blueSoft },
  optionTitle: { fontFamily: fonts.heading, fontSize: 17, color: colors.ink },
  optionDetail: { fontFamily: fonts.text, fontSize: 14, color: colors.muted },
});
