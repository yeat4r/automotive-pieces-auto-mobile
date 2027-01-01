import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { Brand } from '@/constants/theme';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useTheme } from '@/hooks/use-theme';
import { Spring } from '@/lib/motion';

/**
 * The popper on a ticket, and what comes out of it: a handful of paper bits
 * thrown up and out, turning, and falling back past it as they fade. Once,
 * when `on`.
 *
 * They are thrown, not dropped: each leaves with a speed of its own and the
 * same weight pulls on all of them, which is the difference between paper and
 * an animation of paper. In the shop's colours. No loop, no sound.
 *
 * Under Reduce Motion the popper is there and nothing flies: falling,
 * spinning objects are what that setting exists to switch off.
 */
const PIECES = 26;
const LIFE = 1900;
const DAY = [Brand.gold500, Brand.navy800, Brand.red500, Brand.gold400, Brand.navy400];
/** Navy would fall unseen on black. */
const NIGHT = [Brand.gold500, Brand.white, Brand.red500, Brand.gold400, '#8e8e93'];

/** A number in [0, 1) that looks random and is a pure function of its inputs. */
function scatter(i: number, salt: number) {
  const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * A few bits of the same paper, thrown up from a point: a small good thing,
 * where it happens. Once, when `on`; nothing with Reduce Motion.
 */
export function Burst({ on, count = 12 }: { on: boolean; count?: number }) {
  const reduce = useReduceMotion();
  const { dark } = useTheme();
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const angle = -Math.PI * (0.06 + scatter(i, 5) * 0.88);
        const speed = 120 + scatter(i, 6) * 130;
        return { key: i, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, spin: (scatter(i, 7) > 0.5 ? 1 : -1) * (200 + scatter(i, 8) * 400), colour: (dark ? NIGHT : DAY)[i % DAY.length], shape: i % 3 };
      }),
    [count, dark],
  );
  if (!on || reduce) return null;
  return (
    <View style={styles.point} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {pieces.map(({ key, ...p }) => (
        <Piece key={key} {...p} small />
      ))}
    </View>
  );
}

export function Popper({ on }: { on: boolean }) {
  const reduce = useReduceMotion();
  const { dark } = useTheme();
  const pop = useSharedValue(0);
  useEffect(() => {
    if (on) pop.set(withSpring(1, Spring.bouncy));
  }, [on, pop]);
  const horn = useAnimatedStyle(() => ({ opacity: Math.min(1, pop.get() * 2), transform: [{ scale: 0.4 + pop.get() * 0.6 }, { rotate: `${(1 - pop.get()) * -28}deg` }] }));

  // Scattered, but the same scatter every render: a hash of the piece's
  // index rather than Math.random, which a render must not call.
  const pieces = useMemo(
    () =>
      Array.from({ length: PIECES }, (_, i) => {
        // Out of the horn's mouth, which looks up and to the right, and wide of it.
        const angle = -Math.PI * (0.14 + scatter(i, 1) * 0.62);
        const speed = 230 + scatter(i, 2) * 260;
        return {
          key: i,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          spin: (scatter(i, 3) > 0.5 ? 1 : -1) * (240 + scatter(i, 4) * 520),
          colour: (dark ? NIGHT : DAY)[i % DAY.length],
          shape: i % 3,
        };
      }),
    [dark],
  );

  return (
    <View style={styles.box} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {on && !reduce ? pieces.map(({ key, ...p }) => <Piece key={key} {...p} />) : null}
      {/* The phone's own drawing of it: on an iPhone, Apple's. */}
      <Animated.Text allowFontScaling={false} style={[styles.horn, reduce ? null : horn]}>
        🎉
      </Animated.Text>
    </View>
  );
}

function Piece({ vx, vy, spin, colour, shape, small = false }: { vx: number; vy: number; spin: number; colour: string; shape: number; small?: boolean }) {
  const time = useSharedValue(0);
  useEffect(() => {
    time.set(withTiming(1, { duration: LIFE, easing: Easing.linear }));
  }, [time]);
  const fly = useAnimatedStyle(() => {
    // Seconds, with the air slowing the throw and the same weight for all.
    const s = (time.get() * LIFE) / 1000;
    const air = (1 - Math.exp(-2.4 * s)) / 2.4;
    return {
      opacity: time.get() < 0.62 ? 1 : 1 - (time.get() - 0.62) / 0.38,
      transform: [{ translateX: vx * air }, { translateY: vy * air + 150 * s * s * 0.62 }, { rotate: `${spin * air}deg` }, { scaleY: Math.cos(s * 9 + vx) * 0.45 + 0.55 }],
    };
  });
  return <Animated.View style={[styles.piece, small && styles.pieceSmall, shape === 0 ? styles.ribbon : shape === 1 ? styles.square : styles.dot, { backgroundColor: colour }, fly]} />;
}

const styles = StyleSheet.create({
  box: { width: 72, height: 66, alignItems: 'center', justifyContent: 'center' },
  horn: { fontSize: 50, lineHeight: 62 },
  piece: { position: 'absolute', left: 44, top: 20 },
  point: { position: 'absolute', width: 0, height: 0 },
  pieceSmall: { left: -3, top: -3 },
  ribbon: { width: 5, height: 13, borderRadius: 2 },
  square: { width: 8, height: 8, borderRadius: 1.5 },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
