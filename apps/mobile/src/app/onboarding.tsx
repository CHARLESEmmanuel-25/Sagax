import type { TestType } from '@sagax/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Txt, Button, Screen, colors, fonts, radius, spacing } from '../modules/ui/index.ts';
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
          <Button onPress={() => setStep('type')}>Commencer</Button>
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
        <Txt v="data" color="inkMuted">
          1/3
        </Txt>
        <Txt v="display">Quel test prépares-tu ?</Txt>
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
        <Button onPress={goToPlacement} disabled={!type}>
          Continuer
        </Button>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  welcome: { flex: 1, justifyContent: 'center', gap: spacing(4) },
  top: { flex: 1, gap: spacing(3), paddingTop: spacing(6) },
  footer: { gap: spacing(3), paddingBottom: spacing(4) },
  small: { fontFamily: fonts.inter500, fontSize: 12, color: colors.inkMuted, textAlign: 'center' },
  option: {
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.trait,
    padding: spacing(4),
    gap: 2,
  },
  optionSelected: { borderColor: colors.bleu, backgroundColor: colors.bleuSoft },
  optionTitle: { fontFamily: fonts.rubik700, fontSize: 17, color: colors.ink },
  optionDetail: { fontFamily: fonts.inter500, fontSize: 14, color: colors.inkMuted },
});
