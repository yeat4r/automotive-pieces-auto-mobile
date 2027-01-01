import { useEffect } from 'react';
import { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { Ease, Spring, timed } from '@/lib/motion';

const step = (to: number) => withTiming(to, timed(58, Ease.inOut));

/**
 * It shakes its head: what has been typed is not it. Each time `no` is
 * something else, and something; never because it was said before the page
 * opened, which is the caller's to know. Still with reduced motion: the words
 * under it say it too.
 */
export function useShake(no: string | number) {
  const still = useReducedMotion();
  const x = useSharedValue(0);
  useEffect(() => {
    if (!no || still) return;
    x.set(withSequence(step(-9), step(8), step(-7), step(5), step(-3), withSpring(0, Spring.snappy)));
  }, [no, still, x]);
  return useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
}
