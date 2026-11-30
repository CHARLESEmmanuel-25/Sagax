import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { colors } from '../modules/ui/index.ts';
import { useServices } from '../services-context.tsx';

/** First launch (no « Premier pas » yet) → onboarding; otherwise → home. */
export default function Entry() {
  const { api } = useServices();
  const [target, setTarget] = useState<'/onboarding' | '/home' | null>(null);

  useEffect(() => {
    api.getEngagement().then(
      (e) =>
        setTarget(
          e.medals.some((m) => m.id === 'first_step' && m.earned) ? '/home' : '/onboarding',
        ),
      () => setTarget('/onboarding'),
    );
  }, [api]);

  if (target) return <Redirect href={target} />;
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.background,
      }}
    >
      <ActivityIndicator color={colors.blue} />
    </View>
  );
}
