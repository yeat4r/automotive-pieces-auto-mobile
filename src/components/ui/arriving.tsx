import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import { useI18n } from '@/i18n/provider';
import { feel } from '@/lib/haptics';
import { Spring } from '@/lib/motion';
import { useCarMoment } from '@/store/car-moment';
import { Burst } from './confetti';

/** How long the picker takes to leave: the card waits for it, or it would come into its place behind a page. */
const UNCOVERED = 280;

/**
 * A car's card the first time it is in the garage: it comes up into its
 * place once the picker has left, and its maker's badge is greeted with a
 * handful of paper. Three questions were answered to get here, and from here
 * on every part in the shop says whether it fits.
 *
 * `badge` is the middle of that badge, from the card's top and the side it is
 * read from.
 */
export function Arriving({ engineId, badge, children }: { engineId: string; badge: number; children: ReactNode }) {
  const { rtl } = useI18n();
  const just = useCarMoment((s) => s.just === engineId);
  const settled = useCarMoment((s) => s.settled);
  const [greeted, setGreeted] = useState(0);
  const up = useSharedValue(just ? 0 : 1);
  useEffect(() => {
    if (!just) return;
    up.set(0);
    up.set(withDelay(UNCOVERED, withSpring(1, { ...Spring.bouncy, duration: 640 })));
    const timer = setTimeout(() => {
      feel.done();
      setGreeted((n) => n + 1);
      settled();
    }, UNCOVERED + 190);
    return () => clearTimeout(timer);
  }, [just, settled, up]);
  const rise = useAnimatedStyle(() => ({ opacity: Math.min(1, up.get() * 1.8), transform: [{ translateY: (1 - up.get()) * 52 }, { scale: 0.93 + 0.07 * up.get() }] }));
  return (
    <Animated.View style={rise}>
      {children}
      <View pointerEvents="none" style={[{ position: 'absolute', top: badge }, rtl ? { right: badge } : { left: badge }]}>
        {greeted ? <Burst key={greeted} on count={16} /> : null}
      </View>
    </Animated.View>
  );
}
