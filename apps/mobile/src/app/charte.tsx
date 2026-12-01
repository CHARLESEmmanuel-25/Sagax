import { Redirect } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Sax } from '../modules/mascot/index.ts';
import {
  Answer,
  Blurred,
  Button,
  Card,
  Chip,
  Medal,
  OopsPanel,
  QuestionCard,
  Screen,
  SegmentBar,
  StairsHome,
  TopBar,
  Txt,
  colors,
  radius,
  spacing,
  type AnswerState,
  type ColorToken,
} from '../modules/ui/index.ts';

/** Dev showcase of docs/design/charte, opened from Réglages > Développeur (dev builds only). */
export default function Charte() {
  const [picked, setPicked] = useState<number | null>(null);
  const state = (i: number): AnswerState =>
    picked === null ? 'idle' : i === 2 ? 'correct' : i === picked ? 'wrong' : 'idle';
  const swatches: ColorToken[] = [
    'bleu',
    'bleuSoft',
    'or',
    'orSoft',
    'violet',
    'violetSoft',
    'fond',
    'trait',
    'ink',
    'inkMuted',
  ];

  if (!__DEV__) return <Redirect href="/home" />;
  return (
    <Screen>
      <TopBar title="Charte Sagax" />
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.wrap}>
          {swatches.map((c) => (
            <View key={c} style={styles.swatch}>
              <View style={[styles.color, { backgroundColor: colors[c] }]} />
              <Txt v="legende" color="inkMuted">
                {c}
              </Txt>
            </View>
          ))}
        </View>

        <Txt v="titre">Typographie</Txt>
        <Txt v="display">Niveau 4 atteint</Txt>
        <Txt v="titre">Sprint 60 s</Txt>
        <Txt>Chaque terme est multiplié par 3.</Txt>
        <Txt v="chiffre">17/20</Txt>
        <Txt v="data">00:42 · 320/400 XP</Txt>
        <Txt v="legende" color="inkMuted">
          Q 03/10
        </Txt>

        <Txt v="titre">Boutons</Txt>
        <Button block>Continuer</Button>
        <Button variant="secondary" block>
          Plus tard
        </Button>
        <Button variant="or">Ouvrir le coffre</Button>

        <Txt v="titre">Pastilles</Txt>
        <View style={styles.wrap}>
          <Chip tone="or" icon="flame">
            12 JOURS
          </Chip>
          <Chip tone="or">+15 XP</Chip>
          <Chip tone="bleu">EN COURS</Chip>
          <Chip tone="outline">NIV. 4</Chip>
          <Chip>Q 03/10</Chip>
        </View>

        <Txt v="titre">Barres</Txt>
        <SegmentBar value={14} total={20} />
        <View style={styles.blue}>
          <SegmentBar value={6} tone="or" label="62/100" />
        </View>

        <Txt v="titre">Question et réponses (touche une réponse)</Txt>
        <QuestionCard category="Suites logiques" difficulty={2}>
          2, 6, 12, 20, 30, … ?
        </QuestionCard>
        {['40', '42', '44', '36'].map((c, i) => (
          <Answer
            key={c}
            index={(i + 1) as 1 | 2 | 3 | 4}
            state={state(i)}
            onPress={() => setPicked(i)}
          >
            {c}
          </Answer>
        ))}

        <Txt v="titre">Panneau Oups</Txt>
        <OopsPanel
          level={4}
          answer="42"
          xp={2}
          explanation="Les écarts augmentent de 2 : +4, +6, +8, +10, +12."
        />
        <OopsPanel answer="42" explanation={null} cta="Créer mon compte">
          <Blurred />
        </OopsPanel>

        <Txt v="titre">Médailles</Txt>
        <Medal title="Premier pas" description="Termine ton premier test." />
        <Medal title="Série de 7" description="7 jours d'affilée." locked />

        <Txt v="titre">Sax (5 humeurs, niveaux 1, 5, 10)</Txt>
        <View style={styles.wrap}>
          {(['neutral', 'joy', 'thinking', 'encourage', 'oops'] as const).map((m) => (
            <Sax key={m} mood={m} level={1} size={96} />
          ))}
        </View>
        <View style={styles.wrap}>
          {[1, 5, 10].map((l) => (
            <Sax key={l} mood="joy" level={l} size={120} />
          ))}
        </View>

        <Txt v="titre">Escalier</Txt>
        <Card>
          <StairsHome width="100%" height={200} />
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing(4), paddingVertical: spacing(6) },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing(2), alignItems: 'flex-end' },
  swatch: { alignItems: 'center', gap: spacing(1) },
  color: {
    width: 48,
    height: 48,
    borderRadius: radius.xs,
    borderWidth: 2,
    borderColor: colors.trait,
  },
  blue: { backgroundColor: colors.bleu, borderRadius: radius.md, padding: spacing(4) },
});
