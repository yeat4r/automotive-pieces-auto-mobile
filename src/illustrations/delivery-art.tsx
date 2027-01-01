import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import boutique from './drawn/boutique';
import camion from './drawn/camion';
import roue from './drawn/camion-roue';
import { Drawing } from './drawing';

/** The van's own box, and where its wheels stand in it (assets/illustrations/camion.svg). */
const VAN = { width: 152, height: 88, left: 4, top: 8 };
const WHEEL = { size: 25, y: 80.2, at: [41.6, 118] };
/** One turn of a wheel. */
const TURN = 620;

/**
 * The shop's van, in the hand of its artist. It faces the way the page is
 * read, and its wheels are apart from it so that they can turn.
 *
 * `rolling`: it is on the road now. Only ever for an order that is — a van
 * that rolls while the parcel is still on a shelf would be saying something
 * false. `turned` is for one that only drives up to its place: how many turns
 * its wheels have made.
 */
export function Van({ width = 96, rolling = false, turned }: { width?: number; rolling?: boolean; turned?: SharedValue<number> }) {
  const { rtl } = useI18n();
  const still = useReducedMotion();
  const k = width / VAN.width;
  const spin = useSharedValue(0);
  useEffect(() => {
    if (!rolling || still) return;
    spin.set(withRepeat(withTiming(1, { duration: TURN, easing: Easing.linear }), -1));
    return () => cancelAnimation(spin);
  }, [rolling, still, spin]);
  const wheel = useAnimatedStyle(() => ({ transform: [{ rotate: `${(turned ? turned.get() : spin.get()) * 360}deg` }] }));
  // The body rides over the road; the wheels are on it.
  const body = useAnimatedStyle(() => ({ transform: [{ translateY: -Math.abs(Math.sin(spin.get() * Math.PI * 2)) * 1.3 * k }] }));
  return (
    <View style={[{ width, height: VAN.height * k }, rtl && styles.mirrored]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={body}>
        <Drawing xml={camion} width={width} height={VAN.height * k} />
      </Animated.View>
      {WHEEL.at.map((x) => (
        <Animated.View key={x} style={[styles.wheel, { left: (x - VAN.left - WHEEL.size / 2) * k, top: (WHEEL.y - VAN.top - WHEEL.size / 2) * k }, wheel]}>
          <Drawing xml={roue} width={WHEEL.size * k} height={WHEEL.size * k} />
        </Animated.View>
      ))}
    </View>
  );
}

/** The van at the side of the road with its triangle out: the shop cannot be reached from here. */
export function StoppedVan({ width = 150 }: { width?: number }) {
  const { rtl } = useI18n();
  const { dark } = useTheme();
  const van = width * 0.72;
  const tall = (van * VAN.height) / VAN.width;
  const sign = width * 0.15;
  const line = dark ? '#5a5a5e' : '#231f20';
  return (
    <View style={{ width, height: tall + 6 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.road, { top: tall - 2, backgroundColor: line }]} />
      <View style={[styles.parked, rtl ? { left: 0 } : { right: 0 }]}>
        <Van width={van} />
      </View>
      <View style={[styles.parked, { top: tall - sign * 0.98 }, rtl ? { right: width * 0.05 } : { left: width * 0.05 }]}>
        <Svg width={sign} height={sign} viewBox="0 0 30 30">
          <Path d="M15 3.4L27.6 26.6H2.4Z" fill="none" stroke="#231f20" strokeWidth={4.6} strokeLinejoin="round" />
          <Path d="M15 3.4L27.6 26.6H2.4Z" fill="#eb1d25" stroke="#231f20" strokeWidth={1} strokeLinejoin="round" />
          <Path d="M15 11.4L21 22.4H9Z" fill="#ffffff" stroke="#231f20" strokeWidth={1} strokeLinejoin="round" />
        </Svg>
      </View>
    </View>
  );
}

/** The shop's front: an order collected there. */
export function ShopFront({ width = 96 }: { width?: number }) {
  return <Drawing xml={boutique} width={width} height={(width * 94) / 124} />;
}

const styles = StyleSheet.create({
  mirrored: { transform: [{ scaleX: -1 }] },
  wheel: { position: 'absolute' },
  road: { position: 'absolute', left: 0, right: 0, height: 3, borderRadius: 1.5 },
  parked: { position: 'absolute' },
});
