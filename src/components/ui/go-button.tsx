import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { StyleSheet, View, type HostInstance } from 'react-native';
import Animated, { cancelAnimation, Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { familyFor, Radius, Tap, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { Spring } from '@/lib/motion';
import { whereIs, type Rect } from '@/lib/where';
import { useOrderMoment } from '@/store/order-moment';
import { Button } from './button';
import { KEY_DEPTH } from './key';
import { Text } from './text';

const SIZE = Tap.primary + 4;
const R = 11;
const ROUND = 2 * Math.PI * R;
/** How long it takes to go round. */
const DRAW_IN = 380;

export type GoButtonHandle = { /** Where its disc is, or nothing when it is not drawn. */ where: () => Promise<Rect | null> };

/**
 * The button an order goes out by.
 *
 * Pressed, the key stays down, draws in on itself and becomes its own wait:
 * nothing else on the page moves, and there is nothing left to press twice.
 * When the shop has taken the order it is that disc that leaves as the tick
 * (components/order-moment), from where `where` says it is; when it has not,
 * it opens again with its words, and comes back up.
 *
 * Under it is an ordinary button, which is what a screen reader and a
 * keyboard have.
 */
export function GoButton({ ref, label, onPress, disabled = false, loading = false, waiting }: { ref?: Ref<GoButtonHandle>; label: string; onPress: () => void; disabled?: boolean; /** The figure on it is being worked out again. */ loading?: boolean; /** The shop has been asked. */ waiting: boolean }) {
  const { C } = useTheme();
  const { rtl } = useI18n();
  const still = useReducedMotion();
  const [width, setWidth] = useState(0);
  // Drawn over the button while it waits, and until it has opened again.
  const [drawn, setDrawn] = useState(false);
  if (waiting && !drawn && !still) setDrawn(true);
  const disc = useRef<HostInstance>(null);
  const since = useRef(0);
  // Once the tick has left from here there is nothing here.
  const left = useOrderMoment((s) => s.now !== null);
  useImperativeHandle(
    ref,
    () => ({
      where: async () => {
        if (!disc.current) return null;
        // A shop that answers at once still sees the button go round first.
        await new Promise((done) => setTimeout(done, Math.max(0, since.current + DRAW_IN - Date.now())));
        return whereIs(disc.current);
      },
    }),
    [],
  );

  const round = useSharedValue(0);
  const spin = useSharedValue(0);
  useEffect(() => {
    if (!drawn) return;
    if (waiting) {
      since.current = Date.now();
      round.set(withSpring(1, { ...Spring.smooth, duration: DRAW_IN }));
      spin.set(withRepeat(withTiming(1, { duration: 900, easing: Easing.linear }), -1));
      return () => cancelAnimation(spin);
    }
    round.set(
      withDelay(
        40,
        withSpring(0, Spring.smooth, () => {
          runOnJS(setDrawn)(false);
        }),
      ),
    );
  }, [drawn, waiting, round, spin]);

  const shape = useAnimatedStyle(() => ({ width: width + (SIZE - width) * round.get(), borderRadius: Radius.card + (SIZE / 2 - Radius.card) * round.get() }));
  const words = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - round.get() * 2.4) }));
  const wait = useAnimatedStyle(() => ({ opacity: Math.max(0, round.get() * 2 - 1), transform: [{ rotate: `${spin.get() * 360}deg` }] }));
  return (
    <View onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))} style={styles.root}>
      <View style={drawn ? styles.under : undefined}>
        <Button label={label} onPress={onPress} disabled={disabled} working={loading} loading={waiting || drawn} style={styles.button} />
      </View>
      {drawn ? (
        <View pointerEvents="none" style={[styles.over, left && styles.under]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Animated.View style={[styles.disc, { backgroundColor: C.accent }, shape]}>
            <View ref={disc} collapsable={false} style={styles.place} />
            <Animated.View style={[styles.words, { width }, words]}>
              <Text numberOfLines={1} grow={1.4} style={[Type.rowTitle, { fontFamily: familyFor('display', rtl), color: C.onAccent, textAlign: 'center' }]}>
                {label}
              </Text>
            </Animated.View>
            <Animated.View style={[styles.wait, wait]} testID="go-waiting">
              <Svg width={28} height={28}>
                <Circle cx={14} cy={14} r={R} fill="none" stroke={C.onAccent} strokeOpacity={0.16} strokeWidth={3} />
                <Circle cx={14} cy={14} r={R} fill="none" stroke={C.onAccent} strokeWidth={3} strokeLinecap="round" strokeDasharray={[ROUND * 0.28, ROUND]} />
              </Svg>
            </Animated.View>
          </Animated.View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { minHeight: SIZE + KEY_DEPTH },
  button: { minHeight: SIZE + KEY_DEPTH },
  // There for what reads the page, and not seen behind the disc.
  under: { opacity: 0 },
  // Where the key's face is when it is down.
  over: { ...StyleSheet.absoluteFill, top: KEY_DEPTH, alignItems: 'center', justifyContent: 'center' },
  disc: { height: SIZE, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  place: { position: 'absolute', width: SIZE, height: SIZE, alignSelf: 'center' },
  words: { position: 'absolute', alignItems: 'center', paddingHorizontal: 16 },
  wait: { position: 'absolute' },
});
