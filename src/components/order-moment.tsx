import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { runOnJS, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { ZIndex } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { Ease, Spring, timed } from '@/lib/motion';
import { COVER_MS, HOLD_MS, LIFT_MS, useOrderMoment } from '@/store/order-moment';
import type { Rect } from '@/store/basket-bar';

const DISC = 104;
/** The tick, and how long its line is. */
const TICK = 'M31 54.5L45.5 69L74 38.5';
const LENGTH = 63;
const Line = Animated.createAnimatedComponent(Path);

/**
 * The shop has the order.
 *
 * The button went round on itself while the shop was asked (ui/go-button);
 * it is that same disc that leaves the foot of the page for its middle, and
 * the tick is drawn on it. The page changes under it, and when the ground
 * lifts the ticket is coming out. It never takes a tap, and a phone set to
 * reduce motion goes straight to the ticket.
 *
 * After Swiggy's and Opal's (Open UI 1875271590, 1590015945).
 */
export function OrderMoment() {
  const now = useOrderMoment((s) => s.now);
  return now ? <Moment key={now.at} from={now.from} /> : null;
}

function Moment({ from }: { from: Rect }) {
  const { C } = useTheme();
  const clear = useOrderMoment((s) => s.clear);
  const { width, height } = useWindowDimensions();
  const wash = useSharedValue(0);
  const go = useSharedValue(0);
  const tick = useSharedValue(0);
  const ring = useSharedValue(0);
  const away = useSharedValue(0);
  useEffect(() => {
    wash.set(
      withSequence(
        withTiming(1, timed(COVER_MS, Ease.settle)),
        withDelay(
          HOLD_MS,
          withTiming(0, timed(LIFT_MS, Ease.inOut), () => {
            runOnJS(clear)();
          }),
        ),
      ),
    );
    go.set(withSpring(1, { ...Spring.smooth, duration: 460, dampingRatio: 0.8 }));
    tick.set(withDelay(230, withTiming(1, timed(340, Ease.settle))));
    ring.set(withDelay(300, withTiming(1, timed(760))));
    away.set(withDelay(COVER_MS + HOLD_MS, withTiming(1, timed(LIFT_MS - 120, Ease.inOut))));
    // Once: it is drawn for one order.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
  const middle = { x: width / 2, y: height * 0.42 };
  const small = from.height / DISC;
  const ground = useAnimatedStyle(() => ({ opacity: wash.get() }));
  const disc = useAnimatedStyle(() => {
    const p = go.get();
    return {
      opacity: 1 - away.get(),
      transform: [{ translateX: start.x + (middle.x - start.x) * p - DISC / 2 }, { translateY: start.y + (middle.y - start.y) * p - DISC / 2 }, { scale: (small + (1 - small) * p) * (1 - away.get() * 0.14) }],
    };
  });
  const wave = useAnimatedStyle(() => ({ opacity: (1 - ring.get()) * 0.55 * Math.min(1, ring.get() * 8), transform: [{ scale: 1 + ring.get() * 1.1 }] }));
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: LENGTH * (1 - tick.get()) }));
  return (
    <View pointerEvents="none" style={styles.layer} testID="order-moment">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: C.background }, ground]} />
      <Animated.View style={[styles.disc, disc]}>
        <Animated.View style={[styles.ring, { borderColor: C.accent }, wave]} />
        <View style={[styles.face, { backgroundColor: C.accent }]}>
          <Svg width={DISC} height={DISC}>
            <Line d={TICK} fill="none" stroke={C.onAccent} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[LENGTH, LENGTH]} animatedProps={drawn} />
          </Svg>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, zIndex: ZIndex.toast + 1 },
  disc: { position: 'absolute', left: 0, top: 0, width: DISC, height: DISC },
  face: { width: DISC, height: DISC, borderRadius: DISC / 2, overflow: 'hidden' },
  ring: { position: 'absolute', width: DISC, height: DISC, borderRadius: DISC / 2, borderWidth: 2 },
});
