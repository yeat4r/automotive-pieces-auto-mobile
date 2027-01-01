import { useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { Border, familyFor, Radius, Spacing } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { ShopFront, Van } from '@/illustrations/delivery-art';
import { feel } from '@/lib/haptics';
import { Spring } from '@/lib/motion';
import { Fold } from './fold';
import { Text } from './text';

const ART = 92;
/** What is left of the drawing on a card that is not the chosen one. */
const SMALL = 0.56;

/**
 * One way for an order to travel. The chosen one is the larger: its drawing
 * grows, the van driving up to its place, and it says when and where; the
 * other keeps to its name and its price (Uber's list of rides, Open UI
 * 1466726810).
 *
 * `alone`: there is no other way, so there is nothing to choose and it is
 * not drawn as a choice.
 */
export function WayCard({ way, selected, alone = false, title, detail, price, free, onPress, testID }: { way: 'home' | 'shop'; selected: boolean; alone?: boolean; title: string; /** When, and where. */ detail: string | null; price: string; free: boolean; onPress: () => void; testID?: string }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  const still = useReducedMotion();
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const on = useSharedValue(selected ? 1 : 0);
  const turned = useSharedValue(0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    on.set(withSpring(selected ? 1 : 0, Spring.smooth));
    if (selected && !still) turned.set(withSpring(Math.round(turned.get()) + 1, Spring.travel));
  }, [selected, still, on, turned]);
  const side = rtl ? -1 : 1;
  const edge = useAnimatedStyle(() => ({ borderColor: interpolateColor(on.get(), [0, 1], [C.card, C.ink]) }));
  // From the end of the card, where it also shrinks to.
  const art = useAnimatedStyle(() => {
    const k = SMALL + (1 - SMALL) * on.get();
    return { transform: [{ translateX: (side * (ART * (1 - k))) / 2 - side * (1 - on.get()) * 4 }, { scale: k }] };
  });
  return (
    <Pressable
      accessibilityRole={alone ? undefined : 'radio'}
      accessibilityState={alone ? undefined : { checked: selected }}
      aria-checked={alone ? undefined : selected}
      disabled={alone}
      onPress={() => {
        if (selected) return;
        feel.tick();
        onPress();
      }}
      testID={testID}
    >
      {({ pressed }) => (
        <Animated.View style={[styles.card, row, alone ? null : edge, pressed && !selected && styles.pressed]}>
          <View style={styles.words}>
            <Text style={[styles.title, align, { fontFamily: familyFor('bodySemi', rtl) }]}>{title}</Text>
            {detail ? (
              <Fold open={selected || alone}>
                <Text variant="hint" style={[styles.detail, align]}>
                  {detail}
                </Text>
              </Fold>
            ) : null}
            <View style={[row, styles.cost]}>
              {free ? (
                <View style={styles.freeTag}>
                  <Text style={[styles.freeText, { fontFamily: familyFor('bodySemi', rtl) }]}>{price}</Text>
                </View>
              ) : (
                <Text style={[styles.price, { fontFamily: familyFor('bodyMedium', rtl) }]}>{price}</Text>
              )}
            </View>
          </View>
          <Animated.View style={art}>{way === 'home' ? <Van width={ART} turned={turned} /> : <ShopFront width={ART * 0.84} />}</Animated.View>
        </Animated.View>
      )}
    </Pressable>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  card: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three - 2,
    borderRadius: Radius.card,
    borderWidth: Border.selected,
    borderColor: C.card,
    backgroundColor: C.card,
    ...Elevation.resting,
  },
  pressed: { backgroundColor: C.surfacePressed },
  words: { flex: 1, minWidth: 0 },
  title: { fontSize: 16, lineHeight: 22, color: C.text },
  detail: { fontSize: 13, lineHeight: 18, paddingTop: 2 },
  cost: { paddingTop: 4 },
  price: { fontSize: 15, lineHeight: 20, color: C.text },
  freeTag: { paddingHorizontal: Spacing.two, paddingVertical: 1, borderRadius: 6, backgroundColor: C.successSurface },
  freeText: { fontSize: 13, lineHeight: 19, color: C.success },
}));
