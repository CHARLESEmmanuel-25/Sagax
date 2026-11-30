import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Body, Button, Card, Label, Screen, Title, spacing } from '../modules/ui/index.ts';

/** Placeholder until step 7 (home with streak, level, daily goal). */
export default function Home() {
  return (
    <Screen>
      <View style={styles.body}>
        <Title>Sagax</Title>
        <Card style={{ gap: spacing(3) }}>
          <Label>Séance du jour · 3 min</Label>
          <Title size={24}>10 questions sur tes points faibles</Title>
          <Button label="Commencer la séance" onPress={() => router.push('/session/daily')} />
        </Card>
        <Body muted>Accueil complet à l’étape 7.</Body>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ body: { flex: 1, gap: spacing(5), paddingTop: spacing(6) } });
