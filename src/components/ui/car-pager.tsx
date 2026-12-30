import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Fragment, useEffect, useRef, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { interpolate, runOnJS, useAnimatedReaction, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated';

import { MaxContentWidth, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { feel } from '@/lib/haptics';
import type { SavedVehicle } from '@/store/garage';
import { Text } from './text';

/** Between two cards, and how much of the next one is seen at the edge. */
const GAP = 12;
export const PEEK = 18;
const SHADE = 44;
const DOT = 7;
const STEP = 15;

/**
 * The cars of a garage with several, side by side like the cards of a wallet:
 * the next one shows at the edge, a push brings it in front, and what is
 * under them speaks of the one in front. Looking is not choosing: the main
 * car changes by its own button, on the card.
 *
 * In Arabic the first stands on the right and the next come from the left.
 */
export function CarPager({ vehicles, front, onFront, width, render }: { vehicles: SavedVehicle[]; front: number; onFront: (index: number) => void; /** One card's. */ width: number; render: (vehicle: SavedVehicle) => ReactNode }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const list = useAnimatedRef<Animated.ScrollView>();
  const last = vehicles.length - 1;
  const step = width + GAP;
  // The last card stops at the far margin, a little before its turn.
  const most = Math.max(1, last * step - PEEK);
  const stops = vehicles.map((_, i) => Math.min(i * step, most));
  const place = (i: number) => (rtl ? most - stops[i] : stops[i]);

  const x = useSharedValue(place(front));
  const onScroll = useAnimatedScrollHandler((e) => {
    x.set(e.contentOffset.x);
  });
  // 0 with the first car in front, 1 with the second, and everything between.
  const turns = stops.map((_, i) => i);
  const at = useDerivedValue(() => interpolate(rtl ? most - x.get() : x.get(), stops, turns, 'clamp'));

  const shown = useRef(front);
  const arrive = (index: number) => {
    if (shown.current === index) return;
    shown.current = index;
    feel.tick();
    onFront(index);
  };
  useAnimatedReaction(
    () => Math.round(at.get()),
    (now, before) => {
      if (before !== null && now !== before) runOnJS(arrive)(now);
    },
  );
  // Another car made the main one from elsewhere comes in front here.
  useEffect(() => {
    if (shown.current === front) return;
    shown.current = front;
    list.current?.scrollTo({ x: place(front), animated: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the front changes, not when a rotation moves the stops
  }, [front]);
  const placed = useRef(false);

  const dot = useAnimatedStyle(() => ({ transform: [{ translateX: (rtl ? last - at.get() : at.get()) * STEP }] }));

  return (
    <View testID="garage-pager">
      <Animated.ScrollView
        ref={list}
        horizontal
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        decelerationRate="fast"
        snapToOffsets={[...stops].map((s) => (rtl ? most - s : s)).sort((a, b) => a - b)}
        contentContainerStyle={[styles.cards, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
        onContentSizeChange={() => {
          if (placed.current) return;
          placed.current = true;
          list.current?.scrollTo({ x: place(front), animated: false });
        }}
      >
        {vehicles.map((v) => (
          <Fragment key={v.engineId}>{render(v)}</Fragment>
        ))}
      </Animated.ScrollView>
      <View style={[styles.foot, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        <View style={styles.side} />
        <View style={styles.dots} accessible accessibilityLabel={`${front + 1} / ${vehicles.length}`}>
          {vehicles.map((v) => (
            <View key={v.engineId} style={styles.dot} />
          ))}
          <Animated.View style={[styles.dot, styles.here, dot]} />
        </View>
        <View style={[styles.side, { alignItems: rtl ? 'flex-start' : 'flex-end' }]}>
          <Pressable accessibilityRole="button" onPress={() => router.push('/garage/vehicules')} style={({ pressed }) => [styles.all, { flexDirection: rtl ? 'row-reverse' : 'row' }, pressed && { opacity: 0.6 }]} testID="garage-all">
            <Text variant="hint" tone={C.text}>
              {t('catalog.seeAll')}
            </Text>
            <Feather name={rtl ? 'arrow-left' : 'arrow-right'} size={14} color={C.text} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const useStyles = themed(({ C }) => ({
  // Their shadow is cut where the list ends: it has its room under them, and the dots stand in it.
  cards: { gap: GAP, paddingHorizontal: Spacing.three, paddingBottom: SHADE },
  foot: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', alignItems: 'center', paddingHorizontal: Spacing.three, marginTop: Spacing.two - SHADE, marginBottom: -Spacing.two },
  side: { flex: 1 },
  dots: { flexDirection: 'row', gap: STEP - DOT },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: C.switchOff },
  here: { position: 'absolute', left: 0, backgroundColor: C.ink },
  all: { alignItems: 'center', gap: 4, minHeight: Tap.min },
}));
