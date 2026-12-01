import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { feedback } from './feedback.ts';

/** Ambient music while this screen is shown (Accueil, Résultats), faded out when leaving it. */
export function useAmbientMusic() {
  useFocusEffect(
    useCallback(() => {
      feedback.music(true);
      return () => feedback.music(false);
    }, []),
  );
}
