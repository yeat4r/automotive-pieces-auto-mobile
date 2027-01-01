import { Feather } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { runOnJS, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { Brand } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { Ease, Spring, timed } from '@/lib/motion';
import { Spark } from './spark';

const PUCK = 32;
const LANE = 8;

/**
 * The way to free delivery, as a road: the truck stands as far along it as
 * the basket is, and drives on when a part goes in — the same truck, on the
 * same gold, as an order on its way (ui/order-road). At the end is the gift;
 * when the truck gets there it is the gift that is lit, with a glint: the
 * once, as the basket becomes worth it, and not each time the page is opened.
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
  const still = useReducedMotion();
  const [glint, setGlint] = useState(0);
  const along = useSharedValue(0);
  const light = useSharedValue(1);
  const cheer = useSharedValue(1);
  const was = useRef<number | null>(null);
  const earned = useRef(false);
  const arrived = useCallback(() => {
    setThere(true);
    if (earned.current) setGlint(Date.now());
    earned.current = false;
  }, []);
  useEffect(() => {
    const to = Math.max(0, Math.min(1, share));
    earned.current = was.current !== null && was.current < 1 && to >= 1;
    const further = to > (was.current ?? 0);
    was.current = to;
    if (further && !still) {
      light.set(0);
      light.set(withDelay(220, withTiming(1, timed(820, Ease.inOut))));
    }
    along.set(withDelay(100, withSpring(to, Spring.travel)));
  }, [along, light, share, still]);
  // As it is seen to get there, and not when its spring is quite still.
  useAnimatedReaction(
    () => along.get() > 0.992,
    (now, before) => {
      if (!now || before) return;
      runOnJS(arrived)();
      cheer.set(withSequence(withSpring(1.22, Spring.press), withSpring(1, Spring.bouncy)));
    },
  );
  const travel = Math.max(0, width - PUCK);
  const flip = rtl ? -1 : 1;
  const truck = useAnimatedStyle(() => ({ transform: [{ translateX: flip * along.get() * travel }, { scale: cheer.get() }] }));
  // Slid out from under the truck rather than stretched: nothing is laid out again on the way.
  const lane = useAnimatedStyle(() => ({ transform: [{ translateX: flip * (along.get() - 1) * travel }] }));
  const beam = useAnimatedStyle(() => ({ opacity: light.get() > 0 && light.get() < 1 ? 1 : 0, transform: [{ translateX: `${flip * (light.get() * 130 - 65)}%` }] }));
  const end = rtl ? { left: 0 } : { right: 0 };
  const start = rtl ? { right: 0 } : { left: 0 };
  return (
    <View style={styles.road} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {width ? (
        <>
          <View style={styles.rest} />
          <View style={styles.lane}>
            <Animated.View style={[styles.done, start, { width: travel + PUCK / 2 }, lane]}>
              <View style={styles.sheen} />
              <Animated.View style={[StyleSheet.absoluteFill, styles.light, beam]} />
            </Animated.View>
          </View>
          <View style={[styles.puck, styles.goal, end]}>
            <Feather name="gift" size={15} color={C.textMuted} />
          </View>
          <Animated.View style={[styles.puck, styles.truck, start, truck]}>
            <Feather name={there ? 'gift' : 'truck'} size={16} color={C.onAccent} style={rtl && !there ? { transform: [{ scaleX: -1 }] } : undefined} />
          </Animated.View>
          <View style={[styles.reached, end]}>
            <Spark times={glint} color={Brand.gold500} reach={30} />
          </View>
        </>
      ) : null}
    </View>
  );
}

const useStyles = themed(({ C, shadow }) => ({
  road: { height: PUCK, justifyContent: 'center' },
  rest: { height: LANE, marginHorizontal: PUCK / 2, borderRadius: LANE / 2, backgroundColor: C.surfacePressed },
  lane: { position: 'absolute', left: 0, right: 0, height: LANE, borderRadius: LANE / 2, overflow: 'hidden' },
  done: { position: 'absolute', height: LANE, borderRadius: LANE / 2, backgroundColor: Brand.gold500, overflow: 'hidden' },
  sheen: { position: 'absolute', left: LANE / 2, right: LANE / 2, top: 2, height: 2, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.38)' },
  light: { backgroundImage: 'linear-gradient(100deg, rgba(255,255,255,0) 30%, rgba(255,255,255,0.65) 50%, rgba(255,255,255,0) 70%)' },
  reached: { position: 'absolute', top: PUCK / 2, width: PUCK / 2, height: 0 },
  puck: { position: 'absolute', top: 0, width: PUCK, height: PUCK, borderRadius: PUCK / 2, alignItems: 'center', justifyContent: 'center' },
  goal: { backgroundColor: C.surface, borderWidth: 2, borderColor: C.surfacePressed },
  truck: { backgroundColor: Brand.gold500, ...shadow(2, 5, 0.18) },
}));
