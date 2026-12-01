import { Redirect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { entryRoute } from '../modules/onboarding/index.ts';
import { errors } from '../modules/errors/index.ts';
import { Loading, Problem } from '../modules/ui/index.ts';
import { useServices } from '../services-context.tsx';

/** New player → Bienvenue; returning player → home; back down → Sax « oups » and Réessayer. */
export default function Entry() {
  const { api } = useServices();
  const [target, setTarget] = useState<ReturnType<typeof entryRoute> | null>(null);

  const load = useCallback(() => {
    setTarget(null);
    api.getEngagement().then(
      (engagement) => setTarget(entryRoute({ ok: true, engagement })),
      (err: unknown) => {
        errors.capture(err, { screen: 'entry' });
        setTarget(entryRoute({ ok: false }));
      },
    );
  }, [api]);
  useEffect(load, [load]);

  if (target === 'error')
    return (
      <Problem
        title="Oups, Sax n’arrive pas à joindre le serveur."
        text="Vérifie ta connexion, puis on réessaie."
        onPress={load}
      />
    );
  if (target) return <Redirect href={target} />;
  return <Loading />;
}
