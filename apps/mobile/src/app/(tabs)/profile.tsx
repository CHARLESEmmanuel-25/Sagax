import type { EngagementView } from '@sagax/shared';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { rememberLevel } from '../../modules/engagement/index.ts';
import { errors } from '../../modules/errors/index.ts';
import { Sax } from '../../modules/mascot/index.ts';
import {
  Avatar,
  Button,
  Card,
  Chip,
  IconButton,
  Loading,
  Problem,
  Screen,
  Txt,
  sizes,
  spacing,
} from '../../modules/ui/index.ts';
import { useServices } from '../../services-context.tsx';

const inviteSoon = () =>
  Alert.alert(
    'Bientôt',
    'La création de compte arrive dans une prochaine version. Tes réponses sont déjà gardées : rien ne sera perdu.',
  );

/** Profile: who I am, how far I got. The back has no first name yet: « Joueur ». */
export default function Profile() {
  const { api, auth } = useServices();
  const [me, setMe] = useState<{ engagement: EngagementView; anonymous: boolean } | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    Promise.all([api.getEngagement(), auth.ready()]).then(
      ([engagement, session]) => {
        rememberLevel(engagement.level.level);
        setMe({ engagement, anonymous: session.isAnonymous });
      },
      (err: unknown) => {
        errors.capture(err, { screen: 'profile' });
        setFailed(true);
      },
    );
  }, [api, auth]);
  useFocusEffect(load);

  if (failed)
    return <Problem title="Oups, ton profil n’a pas chargé." text="On réessaie ?" onPress={load} />;
  if (!me) return <Loading />;
  const { engagement: e, anonymous } = me;

  return (
    <Screen tab>
      <View style={styles.top}>
        <IconButton icon="settings" label="Réglages" onPress={() => router.push('/settings')} />
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.identity}>
          <Avatar size={sizes.avatarLarge} />
          <Txt v="titre" align="center">
            {anonymous ? 'Joueur anonyme' : 'Joueur'}
          </Txt>
          <Txt
            v="data"
            color="bleuText"
          >{`NIVEAU ${e.level.level} · ${e.level.title.toUpperCase()}`}</Txt>
        </View>

        <View style={styles.stats}>
          <Card style={styles.stat}>
            <Chip tone="or" icon="flame">
              {`${e.streak.days}`}
            </Chip>
            <Txt v="legende" color="inkMuted">
              {e.streak.days > 1 ? 'JOURS DE SÉRIE' : 'JOUR DE SÉRIE'}
            </Txt>
          </Card>
          <Card style={styles.stat}>
            <Chip tone="or">{`${e.xp} XP`}</Chip>
            <Txt v="legende" color="inkMuted">
              XP TOTAL
            </Txt>
          </Card>
        </View>

        <View style={styles.sax}>
          <Sax level={e.level.level} size={160} />
        </View>

        {anonymous && (
          <Card style={styles.invite}>
            <Txt v="sousTitre">Crée ton compte pour garder ta progression</Txt>
            <Txt color="inkMuted">
              Ta série, ton niveau et tes médailles te suivront sur un nouveau téléphone.
            </Txt>
            <Button onPress={inviteSoon}>Créer mon compte</Button>
          </Card>
        )}

        <Button variant="secondary" onPress={() => router.push('/settings')}>
          Réglages
        </Button>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'flex-end', paddingTop: spacing(2) },
  body: { gap: spacing(6), paddingBottom: spacing(6) },
  identity: { alignItems: 'center', gap: spacing(2) },
  stats: { flexDirection: 'row', gap: spacing(4) },
  stat: { flex: 1, gap: spacing(2), alignItems: 'center' },
  sax: { alignItems: 'center' },
  invite: { gap: spacing(3) },
});
