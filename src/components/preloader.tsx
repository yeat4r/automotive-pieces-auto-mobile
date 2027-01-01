import { Image } from 'expo-image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Appearance, StyleSheet, useWindowDimensions, View, type HostInstance } from 'react-native';
import Animated, { Easing, interpolate, interpolateColor, ReduceMotion, runOnJS, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';

import { Clock } from '@/components/clock';
import { Brand, LaunchGround, Radius } from '@/constants/theme';
import { useScheme } from '@/hooks/use-theme';
import { whenCalm } from '@/lib/calm';
import { nameOver } from '@/lib/logo';
import { between, Ease, sprung, timed } from '@/lib/motion';
import { whereIs } from '@/lib/where';
import { COMING, LANDED, launchClock, useLaunch } from '@/store/launch';

/** However slow the network is, it goes after this: a launch screen that waits on a connection is a hang with a logo on it. */
const MAX_MS = 2600;
/** Nothing moves for a phone that asked for that; the name still stays long enough not to be a flash. */
const STILL_MS = 700;
/** A picture that has not said it is there by then will not. */
const PATIENCE = 600;
/** The picture's side in points — `imageWidth` of expo-splash-screen in app.json. */
export const SPLASH_WIDTH = 360;

/** How long the light takes to go under the name, and how long between two when the shop is slow to answer. */
const PASS = 760;
const AGAIN = 520;

/**
 * The middle of the red stroke, from its thick end to where it runs out, in
 * points of the picture: read off splash-swoosh.png, a column at a time. The
 * last two are the road after it, for a light that goes on.
 */
const ROAD = {
  x: [72.1, 91.8, 111.4, 133.9, 159.3, 184.6, 209.9, 235.2, 260.5, 283, 312, 350],
  y: [197.2, 193, 190.6, 188.8, 187.8, 187.7, 188.5, 190.1, 192.5, 195.2, 199.4, 205.6],
};
const START = 62;
const INK = 290;
const END = 350;
const LIGHT = 76;
/** By then the stroke is whole and the light is on its way off: there is nothing left to wait for. */
const WHOLE = 0.82;

/** On the way out, by the launch's clock, in milliseconds. */
const LIFT = 70;
const FLIGHT = { duration: 500, dampingRatio: 0.84 };
/** It is narrower before it is there, so that it never lies over the bell beside the logo. */
const SHRINK = { duration: 430, dampingRatio: 0.9 };
const SHUTTER = { duration: 520, dampingRatio: 1 };

/**
 * The launch screen, carried on from the phone's own.
 *
 * Just the shop's name — AUTOMOTIVE and PIÈCES AUTO, white on the shop's
 * navy, on black by night — no tile, no frame. The phone's splash (app.json)
 * shows it while JavaScript starts; this takes over on its first frame, at
 * exactly that spot.
 *
 * **It is still while the phone works.** The app is laid out underneath
 * first, under a picture that does not move, and only when the phone is
 * drawing on time again (lib/calm) does anything start. It used to move
 * while the home was being built, and that is what made it jerk.
 *
 * Then a headlamp goes by under the name and leaves the logo's red stroke
 * behind it. While the shop has not answered it goes by again. And then the
 * screen does not fade: the name goes up and becomes the logo at the top of
 * the page, the dark opens onto the evening road behind it, and the page
 * comes up piece by piece — all of it by one clock (store/launch), read by
 * both sides, so nothing waits and nothing is there twice.
 *
 * A page with no logo at its top (a notification, a link) has nothing for
 * the name to become: the dark goes up like the shop's own shutter.
 *
 * Only the place, the size and the strength of things change, which the phone
 * draws by itself; nothing here is laid out again while it moves. With
 * reduced motion the stroke is simply there and the screen fades.
 *
 * The native splash can only follow the phone. An app kept dark on a phone
 * kept light starts on the phone's ground and goes to its own while the
 * light goes by.
 */
export function Preloader({ mounted, ready, onShown, onLeave, onDone }: { /** The app is under it. */ mounted: boolean; /** And has something to show. */ ready: boolean; onShown: () => void; /** It starts to go: what is underneath may begin. */ onLeave?: () => void; onDone: () => void }) {
  const still = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const [painted, setPainted] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const [late, setLate] = useState(false);
  const [going, setGoing] = useState(false);
  const root = useRef<HostInstance>(null);

  // The ground the native splash was on: the phone's own, read before the app says otherwise.
  const [phone] = useState(() => (Appearance.getColorScheme() === 'dark' ? ('dark' as const) : ('light' as const)));
  const scheme = useScheme();
  const turned = useSharedValue(0);
  useEffect(() => {
    if (scheme !== phone) turned.set(withTiming(1, timed(500, Ease.inOut)));
  }, [scheme, phone, turned]);

  /** Once: the native splash may go — this is on screen at its spot. */
  const shownOnce = useRef(false);
  const shown = useCallback(() => {
    if (shownOnce.current) return;
    shownOnce.current = true;
    onShown();
    setPainted(true);
  }, [onShown]);
  useEffect(() => {
    // Should the picture never report in, the native splash still goes.
    const a = setTimeout(shown, PATIENCE);
    const b = setTimeout(() => setLate(true), MAX_MS);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [shown]);

  // The light, and how far it has drawn the stroke; the passes after the first only light it.
  const draw = useSharedValue(0);
  const pass = useSharedValue(0);
  useEffect(() => {
    if (!painted || !mounted) return;
    if (still) {
      const t = setTimeout(() => setDrawn(true), STILL_MS);
      return () => clearTimeout(t);
    }
    return whenCalm(() => draw.set(withTiming(1, timed(PASS, Ease.inOut))));
  }, [painted, mounted, still, draw]);
  useAnimatedReaction(
    () => draw.get() >= WHOLE,
    (whole, was) => {
      if (whole && !was) runOnJS(setDrawn)(true);
    },
  );
  const waiting = drawn && !ready && !late;
  useEffect(() => {
    if (waiting && !still) pass.set(withRepeat(withDelay(AGAIN, withTiming(1, timed(PASS + 140, Ease.inOut))), -1));
  }, [waiting, still, pass]);

  // Where the name is going, from the middle of the screen: nowhere, until a page says it has a logo.
  const to = useSharedValue<{ x: number; y: number; scale: number } | null>(null);
  const veil = useSharedValue(1);
  const may = drawn && (ready || late);
  useEffect(() => {
    if (!may) return;
    let off = false;
    // The shop's answer has just been put on the page: that is work too.
    const call = whenCalm(async () => {
      const [logo, here] = await Promise.all([useLaunch.getState().logo?.() ?? null, whereIs(root.current)]);
      if (off) return;
      if (logo && !still) {
        const lands = nameOver(logo, SPLASH_WIDTH);
        to.set({ x: lands.x - (here?.x ?? 0) - width / 2, y: lands.y - (here?.y ?? 0) - height / 2, scale: lands.scale });
      }
      setGoing(true);
      onLeave?.();
      launchClock.set(
        withTiming(1, timed(COMING, Easing.linear), () => {
          if (!still) runOnJS(onDone)();
        }),
      );
      if (still) {
        veil.set(
          withTiming(0, { duration: 260, easing: Ease.inOut, reduceMotion: ReduceMotion.Never }, () => {
            runOnJS(onDone)();
          }),
        );
      }
    }, 240);
    return () => {
      off = true;
      call();
    };
    // Measured once, when it goes: a phone turned meanwhile does not send it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [may]);

  const ground = useAnimatedStyle(() => {
    const t = launchClock.get() * COMING;
    return {
      backgroundColor: interpolateColor(turned.get(), [0, 1], [LaunchGround[phone], LaunchGround[scheme]]),
      opacity: still ? veil.get() : to.get() ? 1 - between(t, 10, 330) : 1,
      transform: [{ translateY: still || to.get() ? 0 : -(height + Radius.hero * 2) * sprung(t - LIFT, SHUTTER) }],
    };
  });
  const name = useAnimatedStyle(() => {
    const t = launchClock.get() * COMING;
    const lands = to.get();
    // Before it goes it draws itself in, as one does before a jump.
    const gather = 1 - 0.05 * Math.sin(Math.PI * Math.min(1, Math.max(0, t / 190)));
    const go = sprung(t - LIFT, FLIGHT);
    const small = sprung(t - LIFT, SHRINK);
    return {
      opacity: still ? veil.get() : lands ? (t >= LANDED ? 0 : 1) : 1 - between(t, 60, 260),
      transform: [{ translateX: lands ? lands.x * go : 0 }, { translateY: lands ? lands.y * go : still ? 0 : -height * 0.3 * sprung(t - LIFT, SHUTTER) }, { scale: gather * (lands ? 1 + (lands.scale - 1) * small : 1) }],
    };
  });
  // The stroke is behind a window that slides off it; what is in the window slides the other way and stays put.
  const ink = useAnimatedStyle(() => ({ transform: [{ translateX: still ? 0 : Math.min(0, tip(draw.get()) - INK) }] }));
  const held = useAnimatedStyle(() => ({ transform: [{ translateX: still ? 0 : -Math.min(0, tip(draw.get()) - INK) }] }));
  const lamp = useAnimatedStyle(() => {
    const p = pass.get() > 0 ? pass.get() : draw.get();
    const x = tip(p);
    return {
      // Caught on its way by the name leaving, it goes out with it.
      opacity: still ? 0 : interpolate(p, [0, 0.12, 0.72, 1], [0, 1, 1, 0]) * (1 - between(launchClock.get() * COMING, 0, 200)),
      transform: [{ translateX: x - LIGHT / 2 }, { translateY: interpolate(x, ROAD.x, ROAD.y) - LIGHT / 2 }, { scale: interpolate(p, [0, 0.3, 1], [0.5, 1, 0.7]) }],
    };
  });

  return (
    <View ref={root} collapsable={false} style={[StyleSheet.absoluteFill, styles.root]} pointerEvents={going ? 'none' : 'auto'} accessibilityRole="progressbar" accessibilityLabel="Automotive Pièces Auto" testID="preloader">
      <Clock style="light" />
      <Animated.View style={[StyleSheet.absoluteFill, styles.ground, ground]} testID="preloader-ground" />
      <Animated.View style={[styles.logo, name]} testID="preloader-name">
        <Animated.View style={[styles.window, ink]} testID="preloader-swoosh">
          <Animated.View style={held}>
            <Image source={require('@/assets/images/splash-swoosh.png')} style={styles.picture} contentFit="contain" />
          </Animated.View>
        </Animated.View>
        <Animated.View style={[styles.lamp, lamp]} />
        <Image
          source={require('@/assets/images/splash-icon.png')}
          style={styles.picture}
          contentFit="contain"
          onLoad={shown}
          // A picture that fails still hands over: the native splash must not stay up.
          onError={shown}
        />
      </Animated.View>
    </View>
  );
}

/** How far along the road the light is, in points of the picture. */
const tip = (p: number) => {
  'worklet';
  return START + (END - START) * p;
};

const styles = StyleSheet.create({
  root: { alignItems: 'center', justifyContent: 'center', zIndex: 1000 },
  // Its round corners are under the edge of the screen until it goes up.
  ground: { bottom: -Radius.hero, borderBottomLeftRadius: Radius.hero, borderBottomRightRadius: Radius.hero },
  logo: { width: SPLASH_WIDTH, height: SPLASH_WIDTH },
  picture: { width: SPLASH_WIDTH, height: SPLASH_WIDTH },
  window: { position: 'absolute', top: 0, left: 0, width: INK, height: SPLASH_WIDTH, overflow: 'hidden' },
  // White in the middle, then the stroke's own red going out into the dark.
  lamp: { position: 'absolute', top: 0, left: 0, width: LIGHT, height: LIGHT, borderRadius: LIGHT / 2, backgroundImage: `radial-gradient(circle closest-side, ${Brand.white} 0%, rgba(255,255,255,0.9) 7%, ${Brand.red500}85 24%, ${Brand.red500}2b 54%, ${Brand.red500}00 100%)` },
});
