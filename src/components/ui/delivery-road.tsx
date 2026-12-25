import { Feather } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { Brand } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';

const PUCK = 32;
const LANE = 8;

/**
 * The way to free delivery, as a road: the truck stands as far along it as
 * the basket is, and drives on when a part goes in — the same truck, on the
 * same gold, as an order on its way (ui/order-road). At the end is the gift;
 * when the truck gets there it is the gift that is lit.
 *
 * Decorative: what is left to spend is said in words beside it.
 */
export function DeliveryRoad({ share }: { share: number }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  const [width, setWidth] = useState(0);
  // Said by the truck when it gets there, not by the basket when it is worth enough.
  const [there, setThere] = useState(false);
  if (there && share < 1) setThere(false);
  const along = useSharedValue(0);
  const cheer = useSharedValue(1);
  useEffect(() => {
    const to = Math.max(0, Math.min(1, share));
    along.set(
      withDelay(
        100,
        withTiming(to, { duration: 850, easing: Easing.inOut(Easing.cubic), reduceMotion: ReduceMotion.System }, (done) => {
          if (!done || to < 1) return;
          runOnJS(setThere)(true);
          cheer.set(withSequence(withTiming(1.24, { duration: 140, reduceMotion: ReduceMotion.System }), withSpring(1, { damping: 7, stiffness: 190, reduceMotion: ReduceMotion.System })));
        }),
      ),
    );
  }, [along, cheer, share]);
  const travel = Math.max(0, width - PUCK);
  const flip = rtl ? -1 : 1;
  const truck = useAnimatedStyle(() => ({ transform: [{ translateX: flip * along.get() * travel }, { scale: cheer.get() }] }));
  const lane = useAnimatedStyle(() => ({ width: along.get() * travel + PUCK / 2 }));
  const end = rtl ? { left: 0 } : { right: 0 };
  const start = rtl ? { right: 0 } : { left: 0 };
  return (
    <View style={styles.road} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {width ? (
        <>
          <View style={styles.rest} />
          <Animated.View style={[styles.done, start, lane]} />
          <View style={[styles.puck, styles.goal, end]}>
            <Feather name="gift" size={15} color={C.textMuted} />
          </View>
          <Animated.View style={[styles.puck, styles.truck, start, truck]}>
            <Feather name={there ? 'gift' : 'truck'} size={16} color={Brand.navy950} style={rtl && !there ? { transform: [{ scaleX: -1 }] } : undefined} />
          </Animated.View>
        </>
      ) : null}
    </View>
  );
}

const useStyles = themed(({ C, shadow }) => ({
  road: { height: PUCK, justifyContent: 'center' },
  rest: { height: LANE, marginHorizontal: PUCK / 2, borderRadius: LANE / 2, backgroundColor: C.surfacePressed },
  done: { position: 'absolute', height: LANE, borderRadius: LANE / 2, backgroundColor: Brand.gold500 },
  puck: { position: 'absolute', top: 0, width: PUCK, height: PUCK, borderRadius: PUCK / 2, alignItems: 'center', justifyContent: 'center' },
  goal: { backgroundColor: C.surface, borderWidth: 2, borderColor: C.surfacePressed },
  truck: { backgroundColor: Brand.gold500, ...shadow(2, 5, 0.18) },
}));
