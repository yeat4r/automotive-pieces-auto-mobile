import { Image } from 'expo-image';
import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';

import { Ease } from '@/lib/motion';
import { useLaunch } from '@/store/launch';

const DAY = require('@/assets/images/garage-road.webp');
const NIGHT = require('@/assets/images/garage-road-night.webp');
const LIGHTS = require('@/assets/images/garage-road-lights.webp');

/** The photograph, and where the car is in it. */
const PHOTO = { width: 1672, height: 941, carX: 1218, carY: 506 };
/** How much of it a wide window shows across: the car, the road it takes, and what its lamps light. */
const ACROSS = 900;

/**
 * The shop's own photograph of a car on the road, from the end of the day to
 * the night: Compte → Apparence, the welcome and the sign-in.
 *
 * `hour` is the time, 0 with the sun still there and 1 in the dark, and it is
 * two photographs of the same instant, one over the other, so nothing moves
 * as the light goes. `lit` is the switch in the car: the lamps come up as a
 * lamp does, quickly and then softly, and their light reaches the road.
 *
 * The camera is never quite still. It comes to rest as the screen opens, and
 * then breathes, a few points over several seconds — felt rather than seen.
 * Everything is a transform or an opacity on the UI thread. With reduced
 * motion it is a photograph.
 *
 * The night pictures are made from the owner's by scripts/make-night-photos.py.
 * To put others in their place, keep the size and the place of the car.
 */
export function RoadPhoto({ width, height, hour, lit, mirrored = false }: { width: number; height: number; hour: SharedValue<number>; lit: boolean; /** The car goes the other way, in a language read that way. */ mirrored?: boolean }) {
  const focused = useIsFocused();
  const still = useReducedMotion();
  const k = Math.max(width / ACROSS, height / PHOTO.height);
  // The car a little right of the middle, its light ahead of it; never past an edge of the photograph.
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const left = clamp(width * 0.56 - PHOTO.carX * k, width - PHOTO.width * k, 0);
  const top = clamp(height * 0.56 - PHOTO.carY * k, height - PHOTO.height * k, 0);
  const sheet = { width: PHOTO.width * k, height: PHOTO.height * k };

  const arrive = useSharedValue(still ? 1 : 0);
  const breath = useSharedValue(0);
  useEffect(() => {
    if (still) return arrive.set(1);
    const settle = () => arrive.set(withTiming(1, { duration: 1900, easing: Ease.settle }));
    if (useLaunch.getState().over) return settle();
    // Under the launch screen nobody would see it: it comes to rest as the dark opens onto it.
    return useLaunch.subscribe((s) => {
      if (s.over) settle();
    });
  }, [still, arrive]);
  useEffect(() => {
    if (still || !focused) return;
    breath.set(withRepeat(withTiming(1, { duration: 9000, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(breath);
  }, [still, focused, breath]);

  const lamp = useSharedValue(lit ? 1 : 0);
  useEffect(() => {
    if (still) return lamp.set(lit ? 1 : 0);
    lamp.set(lit ? withDelay(420, withTiming(1, { duration: 900, easing: Ease.settle })) : withTiming(0, { duration: 380, easing: Ease.inOut }));
  }, [lit, still, lamp]);

  const camera = useAnimatedStyle(() => {
    const near = 1 + (1 - arrive.get()) * 0.12 + breath.get() * 0.028 + hour.get() * 0.02;
    return { transform: [{ translateX: interpolate(breath.get(), [0, 1], [0, -7]) }, { scale: near }] };
  });
  const night = useAnimatedStyle(() => ({ opacity: hour.get() }));
  // Once it is dark the day is taken away, or its bright edge shows through a rounded corner.
  const day = useAnimatedStyle(() => ({ opacity: hour.get() >= 1 ? 0 : 1 }));
  // By day there is nothing for a lamp to light.
  const lights = useAnimatedStyle(() => ({ opacity: lamp.get() * hour.get() }));

  return (
    <View style={[styles.window, { width, height }, mirrored && styles.mirrored]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="road-scene">
      <Animated.View style={[styles.sheet, sheet, { left, top, transformOrigin: [PHOTO.carX * k, PHOTO.carY * k, 0] }, camera]}>
        <Animated.View style={[StyleSheet.absoluteFill, day]}>
          <Image source={DAY} style={StyleSheet.absoluteFill} contentFit="fill" accessibilityIgnoresInvertColors />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, night]}>
          <Image source={NIGHT} style={StyleSheet.absoluteFill} contentFit="fill" accessibilityIgnoresInvertColors />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, lights]}>
          <Image source={LIGHTS} style={StyleSheet.absoluteFill} contentFit="fill" accessibilityIgnoresInvertColors />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  window: { overflow: 'hidden', backgroundColor: '#000000' },
  mirrored: { transform: [{ scaleX: -1 }] },
  sheet: { position: 'absolute' },
});
