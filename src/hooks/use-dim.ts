import { useEffect } from 'react';
import { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { Ease, LASTING, timed } from '@/lib/motion';

/** A figure that is being worked out again. Still read, and no longer vouched for. */
const DIM = 0.55;

/**
 * For a figure a newer one is on its way to replace: it dims, and lights up
 * again with the new one. One that is answered at once never dims at all, so
 * a basket counted up quickly does not blink at each tap.
 */
export function useDim(stale: boolean) {
  const light = useSharedValue(1);
  useEffect(() => {
    light.set(stale ? withDelay(LASTING, withTiming(DIM, timed(220, Ease.inOut))) : withTiming(1, timed(180, Ease.inOut)));
  }, [stale, light]);
  return useAnimatedStyle(() => ({ opacity: light.get() }));
}
