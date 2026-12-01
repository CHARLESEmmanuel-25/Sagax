import { StyleSheet, View } from 'react-native';
import { Sax } from '../../modules/mascot/index.ts';
import { Screen, Txt, spacing } from '../../modules/ui/index.ts';

/** Progression (maquette 14): readiness, categories and medals come in phase 3e. */
export default function Progress() {
  return (
    <Screen tab>
      <View style={styles.top}>
        <Txt v="display">Progression</Txt>
      </View>
      <View style={styles.center}>
        <Sax mood="thinking" size={140} />
        <Txt color="inkMuted" align="center">
          Sax prépare tes statistiques.
        </Txt>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { paddingTop: spacing(4) },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing(4) },
});
