import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Screen, StairsPremium, TopBar, Txt, spacing } from '../modules/ui/index.ts';

/** Premium (maquette 06), slides up from the bottom. No purchase yet. */
export default function Paywall() {
  return (
    <Screen>
      <TopBar close onPress={() => router.back()} />
      <View style={styles.center}>
        <StairsPremium width={240} height={160} />
        <Txt v="display" align="center">
          Sagax Premium
        </Txt>
        <Txt color="inkMuted" align="center">
          Tests complets illimités et toutes les astuces. Bientôt disponible.
        </Txt>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing(4) },
});
