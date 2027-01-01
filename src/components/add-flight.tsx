import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOut, interpolate, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { create } from 'zustand';

import { PartImage } from '@/components/ui/part-image';
import { Text } from '@/components/ui/text';
import { Brand, familyFor, Radius, Spacing, studio, ZIndex } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { Ease, Spring } from '@/lib/motion';
import type { Rect } from '@/store/basket-bar';

type Point = { x: number; y: number };

/**
 * A part on its way into the basket. It is the part's own picture that
 * leaves, from where it is on the screen and as large as it is there, and
 * grows small along a throw — to the pile on the basket's bar from a list
 * (components/basket-bar), to the basket in the header from the part's page.
 * A disc that came out of the button said "something went in"; the picture
 * says what.
 *
 * On iOS 26 the product page's buttons are the system's own (SystemIsland)
 * and cannot open to "✓ Ajouté" as the drawn island does; there the flight
 * lands on a small "Ajouté au panier" under the basket instead (`confirm`),
 * a tap from it.
 *
 * Drawn once at the root, over the headers, in window coordinates.
 */
type Flight = {
  id: number;
  /** The picture, where it is. */
  from: Rect;
  /** The middle of where it goes, and how large it is when it gets there. */
  to: Point;
  small: number;
  slug: string;
  imageUrl: string | null;
  confirm: boolean;
};

type FlightState = {
  flight: Flight | null;
  launch: (f: Omit<Flight, 'id'>) => void;
};

let next = 1;
export const useFlight = create<FlightState>()((set) => ({
  flight: null,
  launch: (f) => set({ flight: { ...f, id: next++ } }),
}));

export const FLY_MS = 620;
const SAID_MS = 2200;
/** A picture larger than this leaves at this size: it is on its way before anybody could say. */
const LARGEST = 220;

export function AddFlightHost() {
  const styles = useStyles();
  const flight = useFlight((s) => s.flight);
  const reduced = useReducedMotion();
  const [said, setSaid] = useState<Flight | null>(null);
  const [flying, setFlying] = useState<Flight | null>(null);
  const [seen, setSeen] = useState<Flight | null>(null);
  // A new flight: it takes off now (none with reduced motion), and says so when it lands.
  if (flight !== seen) {
    setSeen(flight);
    setFlying(flight && !reduced ? flight : null);
    if (flight && reduced && flight.confirm) setSaid(flight);
  }

  useEffect(() => {
    if (!flying) return;
    const landed = setTimeout(() => {
      setFlying(null);
      if (flying.confirm) setSaid(flying);
    }, FLY_MS);
    return () => clearTimeout(landed);
  }, [flying]);

  useEffect(() => {
    if (!said) return;
    const gone = setTimeout(() => setSaid(null), SAID_MS);
    return () => clearTimeout(gone);
  }, [said]);

  return (
    <View pointerEvents="box-none" style={styles.layer}>
      {flying ? <Token key={flying.id} flight={flying} /> : null}
      {said ? <Said key={said.id} at={said.to} onDone={() => setSaid(null)} /> : null}
    </View>
  );
}

/** The part itself, growing small along a throw into the basket. */
function Token({ flight }: { flight: Flight }) {
  const { Elevation } = useTheme();
  const styles = useStyles();
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withTiming(1, { duration: FLY_MS, easing: Ease.inOut, reduceMotion: ReduceMotion.System }));
  }, [progress]);
  const { from, to, small } = flight;
  const side = Math.min(LARGEST, from.width, from.height);
  const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
  const end = small / side;
  // Up first, then down into the basket: a throw, not a slide. The point it bends round is over the higher of the two.
  const bend = { x: start.x + (to.x - start.x) * 0.34, y: Math.min(start.y, to.y) - 70 };
  const lean = to.x < start.x ? -9 : 9;
  const style = useAnimatedStyle(() => {
    const t = progress.get();
    const a = (1 - t) * (1 - t);
    const b = 2 * (1 - t) * t;
    return {
      opacity: interpolate(t, [0.9, 1], [1, 0], 'clamp'),
      transform: [
        { translateX: a * start.x + b * bend.x + t * t * to.x - side / 2 },
        { translateY: a * start.y + b * bend.y + t * t * to.y - side / 2 },
        { rotate: `${Math.sin(Math.PI * t) * lean}deg` },
        { scale: interpolate(t, [0, 0.16, 1], [1, 1.04, end]) },
      ],
    };
  });
  // Nothing behind it while it is still on the page it is leaving.
  const ground = useAnimatedStyle(() => ({ opacity: interpolate(progress.get(), [0, 0.22], [0, 1], 'clamp') }));
  return (
    <Animated.View pointerEvents="none" style={[styles.token, { width: side, height: side }, style]}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.ground, { borderRadius: Math.min(side / 2, 13 / end) }, Elevation.lifted, ground]} />
      <PartImage slug={flight.slug} imageUrl={flight.imageUrl} size={Math.round(side * 0.82)} />
    </Animated.View>
  );
}

/** "✓ Ajouté au panier", hanging under the basket it landed in — a tap opens the basket. */
function Said({ at, onDone }: { at: Point; onDone: () => void }) {
  const { C, Elevation } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(t('product.added'));
  }, [t]);
  return (
    <Animated.View
      entering={FadeInUp.springify(Spring.smooth.duration).dampingRatio(0.86).reduceMotion(ReduceMotion.System)}
      exiting={FadeOut.duration(160).reduceMotion(ReduceMotion.System)}
      style={[styles.said, { right: Spacing.three, top: at.y + 30 }]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('product.added')}, ${t('product.viewCart')}`}
        onPress={() => {
          onDone();
          router.navigate('/panier');
        }}
        style={({ pressed }) => [styles.saidPill, Elevation.lifted, { flexDirection: rtl ? 'row-reverse' : 'row' }, pressed && styles.pressed]}
        testID="added-said"
      >
        <Feather name="check-circle" size={16} color={Brand.gold400} />
        <Text style={[styles.saidText, { fontFamily: familyFor('bodySemi', rtl) }]}>{t('product.added')}</Text>
        <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={16} color={C.onDarkMuted} />
      </Pressable>
    </Animated.View>
  );
}

const useStyles = themed(({ C }) => ({
  layer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: ZIndex.toast },
  token: { position: 'absolute', left: 0, top: 0, alignItems: 'center', justifyContent: 'center' },
  ground: { ...studio(C) },
  said: { position: 'absolute' },
  saidPill: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radius.pill,
    backgroundColor: C.slab,
  },
  saidText: { fontSize: 14, lineHeight: 19, color: C.textInverse },
  pressed: { opacity: 0.85 },
}));
