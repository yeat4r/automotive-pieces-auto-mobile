import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';

import type { OrderStatus } from '@/api/orders';
import { studio } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { Crosses } from '@/illustrations/crosses';
import { ShopFront, Van } from '@/illustrations/delivery-art';
import borne from '@/illustrations/drawn/borne';
import { Drawing } from '@/illustrations/drawing';
import { ParcelArt } from '@/illustrations/milestone';
import { Spring } from '@/lib/motion';
import { Burst } from './confetti';
import { Tick } from './tick';

const TALL = 142;
/** Where the road is, from the top; what stands on it stands on that. */
const ROAD = 112;
const VAN = 152;
/** One dash of the road and the gap after it, and how long the van takes over them. */
const DASH = 44;
const PER_DASH = 420;
/** A kilometre stone goes by every so often. */
const STONE = 30;
const STONE_EVERY = 3400;

/**
 * Where an order is, as a picture: in the shop, in its box, on the road, at
 * the door. Of the four only one moves on its own, because only one of them
 * is moving — the van rolls, and the road goes by under it, once the shop has
 * really marked the order shipped, and never before.
 *
 * Decorative: the state is said in words under it. After Shop's and Wolt's
 * tracking, in Open UI (1654998547, 1333551306).
 */
export function OrderScene({ status, pickup = false, glad = false }: { status: OrderStatus; pickup?: boolean; /** It has just come, and this is the first look at it: a handful of paper. */ glad?: boolean }) {
  const { C } = useTheme();
  const styles = useStyles();
  const [width, setWidth] = useState(0);
  const rolling = status === 'SHIPPED' && !pickup;
  const middle = width / 2;
  // It comes to its place as the page opens, from the side it has come from.
  const { rtl } = useI18n();
  const come = useSharedValue(0);
  useEffect(() => {
    come.set(withDelay(120, withSpring(1, Spring.travel)));
  }, [come]);
  const arrive = useAnimatedStyle(() => ({ opacity: Math.min(1, come.get() * 2.4), transform: [{ translateX: rolling ? (rtl ? 1 : -1) * (1 - come.get()) * 150 : 0 }, { translateY: rolling ? 0 : (1 - come.get()) * 18 }] }));
  const art = rolling ? { width: VAN, height: (VAN * 88) / 152, foot: 3 } : status === 'PREPARED' || status === 'DELIVERED' ? { width: 104, height: 101, foot: 4 } : { width: 122, height: 92, foot: 5 };
  return (
    <View style={styles.scene} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID={rolling ? 'order-scene-rolling' : 'order-scene'}>
      {width ? (
        <>
          {rolling ? <Stone width={width} /> : null}
          <View style={[styles.road, { top: ROAD }]} />
          <Dashes width={width} rolling={rolling} colour={C.textFaint} />
          <Animated.View style={[styles.art, { left: middle - art.width / 2, top: ROAD - art.height + art.foot }, arrive]}>
            {rolling ? (
              <Van width={VAN} rolling />
            ) : status === 'PREPARED' || status === 'DELIVERED' ? (
              <ParcelArt width={104} />
            ) : (
              <ShopFront width={122} />
            )}
            {status === 'DELIVERED' ? (
              <>
                <Tick size={38} after={420} style={styles.tick} />
                <View style={styles.paper}>
                  <Burst on={glad} count={20} />
                </View>
              </>
            ) : null}
          </Animated.View>
          <Crosses at={[{ x: middle - 104, y: 40, arm: 5.5, line: 2.8 }, { x: middle + 102, y: 30, arm: 5, line: 2.8 }, { x: middle + 118, y: 84, arm: 4.5, line: 2.8 }]} />
        </>
      ) : null}
    </View>
  );
}

/** The dashes of the road, going by under a van that rolls and still under everything else. */
function Dashes({ width, rolling, colour }: { width: number; rolling: boolean; colour: string }) {
  const styles = useStyles();
  const { rtl } = useI18n();
  const still = useReducedMotion();
  const by = useSharedValue(0);
  useEffect(() => {
    if (!rolling || still) return;
    by.set(withRepeat(withTiming(1, { duration: PER_DASH, easing: Easing.linear }), -1));
    return () => cancelAnimation(by);
  }, [rolling, still, by]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: (rtl ? 1 : -1) * by.get() * DASH }] }));
  const whole = width + DASH * 2;
  return (
    <Animated.View style={[styles.dashes, { left: -DASH, top: ROAD + 10 }, slide]}>
      <Svg width={whole} height={3}>
        <Line x1={0} x2={whole} y1={1.5} y2={1.5} stroke={colour} strokeWidth={3} strokeLinecap="round" strokeDasharray={[DASH * 0.45, DASH * 0.55]} />
      </Svg>
    </Animated.View>
  );
}

/** A kilometre stone at the side of the road, left behind and met again. */
function Stone({ width }: { width: number }) {
  const styles = useStyles();
  const { rtl } = useI18n();
  const still = useReducedMotion();
  const by = useSharedValue(still ? 0.14 : 0);
  useEffect(() => {
    if (still) return;
    by.set(withRepeat(withTiming(1, { duration: STONE_EVERY, easing: Easing.linear }), -1));
    return () => cancelAnimation(by);
  }, [still, by]);
  const slide = useAnimatedStyle(() => {
    const along = by.get() * (width + STONE * 2) - STONE * 2;
    const x = rtl ? along : width - along - STONE;
    // Behind the van it is not there: its foot showed between the wheels, and read as a fault in the drawing.
    const behind = x > (width - VAN) / 2 && x + STONE < (width + VAN) / 2;
    return { opacity: behind ? 0 : 1, transform: [{ translateX: x }] };
  });
  return (
    <Animated.View style={[styles.stone, slide]}>
      <Drawing xml={borne} width={STONE} height={(STONE * 86) / 70} />
    </Animated.View>
  );
}

const useStyles = themed(({ C, dark }) => ({
  scene: { height: TALL, overflow: 'hidden', ...studio(C) },
  road: { position: 'absolute', left: 0, right: 0, height: 3, backgroundColor: dark ? '#5a5a5e' : '#231f20' },
  dashes: { position: 'absolute' },
  stone: { position: 'absolute', left: 0, top: ROAD - (STONE * 86) / 70 + 3 },
  art: { position: 'absolute' },
  tick: { right: -8, bottom: 2, borderColor: C.raised },
  // From the middle of the tick.
  paper: { position: 'absolute', right: 11, bottom: 21 },
}));
