import { useEffect } from 'react';
import { Easing, useDerivedValue, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { APART } from '@/components/arrive';
import { AT_ONCE, timed } from '@/lib/motion';
import { COMING, launchClock } from '@/store/launch';

/**
 * The clock a row of pieces comes up by when the shop answers
 * (components/arrive): from nothing once there was a wait to speak of, and
 * already at its end when there was none — what was here all along does not
 * make an entrance.
 *
 * `turn`: on the page the app opens on, the place of its first piece in that
 * page's own arrival. Nothing of the row is there before its turn, however
 * soon the shop has answered.
 */
export function useComing(here: boolean, turn?: number): Pick<SharedValue<number>, 'get'> {
  const come = useSharedValue(1);
  useEffect(() => {
    if (here) {
      come.set(withTiming(1, timed(COMING, Easing.linear)));
      return;
    }
    const timer = setTimeout(() => come.set(0), AT_ONCE);
    return () => clearTimeout(timer);
  }, [here, come]);
  return useDerivedValue(() => (turn === undefined || launchClock.get() >= 1 ? come.get() : Math.min(come.get(), launchClock.get() - turn * APART)));
}
