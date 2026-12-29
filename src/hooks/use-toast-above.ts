import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { useToast } from '@/store/toast';

/**
 * A message comes in over a page's own bar rather than on it: for five
 * seconds "Pièce retirée · Annuler" lay across "Commander". The page with the
 * bar says how tall it is, from the foot of the screen, while it is in front.
 */
export function useToastAbove(height: number) {
  useFocusEffect(
    useCallback(() => {
      useToast.setState({ above: height });
      return () => useToast.setState((s) => (s.above === height ? { above: 0 } : {}));
    }, [height]),
  );
}
