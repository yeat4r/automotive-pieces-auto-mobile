import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { productsApi, type Family } from '@/api/catalogue';
import { studioDisc } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { BASKET_RATIO, BasketArt } from '@/illustrations/empty-art';
import { Spring } from '@/lib/motion';
import { useGarage } from '@/store/garage';
import { FamilyName } from './family-name';
import { PartImage } from './part-image';
import { PressScale } from './press-scale';
import { ZoomFrom, ZoomLink } from './zoom';

/** Where each hangs round the basket: across, as a share of the width, and down, in points. The best filled first. */
const PLACES = [
  { x: 0.33, y: 35 },
  { x: 0.67, y: 35 },
  { x: 0.12, y: 120 },
  { x: 0.88, y: 120 },
];
/** Where the basket begins, and how tall it all is at its own size on a phone's width. */
const TOP = 116;
const OWN = 282;
export const SCENE_HOLDS = PLACES.length;

/**
 * The empty basket, and round it the shop's families on their way in, each a
 * door to its parts: the artist's drawing had a brake disc and a spark plug
 * falling in along dotted arcs, and they could not be opened.
 *
 * They come out of the basket to their places as it appears, one after the
 * other. A family with a picture of its own shows it whole, on white.
 *
 * `room` is the height the page has for it: on a tall phone the drawing takes
 * a little more of it, rather than leave a hand's width of nothing under the
 * buttons.
 */
export function BasketScene({ width, room, families }: { width: number; room: number; families: Family[] }) {
  const { C } = useTheme();
  const { rtl } = useI18n();
  const k = Math.min(1.24, Math.max(1, room / OWN));
  const basket = Math.round(Math.min(232, width * 0.48 * k));
  const tall = basket * BASKET_RATIO;
  const top = TOP * k;
  const height = Math.round(top + tall);
  const left = (width - basket) / 2;
  // In the drawing's own measure: a point of the basket, on the page.
  const at = (x: number, y: number) => `${(left + ((x - 86) / 236) * basket).toFixed(1)} ${(top + ((y - 62) / 216) * tall).toFixed(1)}`;
  const r = Math.round((width < 330 ? 29 : 32) * Math.min(k, 1.16));
  const shown = families.slice(0, SCENE_HOLDS);
  const place = (i: number) => ({ x: width * (rtl ? 1 - PLACES[i].x : PLACES[i].x), y: PLACES[i].y * k });

  const settle = useSharedValue(0);
  useEffect(() => {
    settle.set(withSpring(1, Spring.bouncy));
  }, [settle]);
  const bounce = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - settle.get()) * 14 }, { scale: 0.94 + settle.get() * 0.06 }] }));

  // The way each takes: over the handle for the two above, over the rim for the two beside.
  const way = (i: number) => {
    const { x, y } = place(i);
    const side = x < width / 2 ? 1 : -1;
    return i < 2
      ? `M ${x + side * (r + 5)} ${y + 10} Q ${width / 2 - side * 9} ${y + 22} ${width / 2 - side * 8} ${top - 6}`
      : `M ${x + side * (r + 4)} ${y - 12} Q ${x + side * (r + 26)} ${y - 22} ${side > 0 ? at(134, 118) : at(284, 112)}`;
  };

  return (
    <View style={{ width, height }} testID="basket-scene">
      <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width={width} height={height}>
          {shown.map((f, i) => (
            <Path key={f.id} d={way(i)} fill="none" stroke={C.textFaint} strokeOpacity={0.6} strokeWidth={1.6} strokeLinecap="round" strokeDasharray="3 6" />
          ))}
        </Svg>
        <Animated.View style={[{ position: 'absolute', left, top }, bounce]}>
          <BasketArt width={basket} />
        </Animated.View>
      </View>
      {shown.map((f, i) => (
        <Falling key={f.id} family={f} order={i} r={r} room={Math.min(96, width * 0.26)} {...place(i)} from={{ x: width / 2, y: top + tall * 0.42 }} />
      ))}
    </View>
  );
}

function Falling({ family, order, x, y, r, room, from }: { family: Family; order: number; x: number; y: number; r: number; room: number; from: { x: number; y: number } }) {
  const styles = useStyles();
  const { t } = useI18n();
  const engineId = useGarage((s) => s.active?.engineId);
  const out = useSharedValue(0);
  useEffect(() => {
    out.set(withDelay(140 + order * 80, withSpring(1, Spring.travel)));
  }, [out, order]);
  const dx = from.x - x;
  const dy = from.y - y;
  const moving = useAnimatedStyle(() => {
    const p = out.get();
    return { opacity: Math.min(1, p * 2.5), transform: [{ translateX: (1 - p) * dx }, { translateY: (1 - p) * dy }, { scale: 0.3 + p * 0.7 }] };
  });
  return (
    <Animated.View style={[styles.place, { left: x - room / 2, top: y - r, width: room }, moving]}>
      <ZoomLink href={{ pathname: '/famille/[family]', params: { family: family.slug, familyName: family.name } }}>
        <PressScale accessibilityRole="button" accessibilityLabel={`${family.name}, ${t('catalog.partCount', { n: family.productCount })}`} onPressIn={() => productsApi.prefetchFamily(family.slug, engineId)} style={styles.family} scaleTo={0.92}>
          <ZoomFrom style={[styles.disc, { width: r * 2, height: r * 2, borderRadius: r }, family.imageUrl ? styles.plate : null]}>
            <PartImage slug={family.slug} imageUrl={family.imageUrl} size={Math.round(r * (family.imageUrl ? 1.6 : 1.4))} label={family.name} drawn />
          </ZoomFrom>
          <FamilyName name={family.name} room={room} style={styles.name} />
        </PressScale>
      </ZoomLink>
    </Animated.View>
  );
}

const useStyles = themed(({ C, dark, Elevation }) => ({
  place: { position: 'absolute' },
  family: { alignItems: 'center', gap: 5 },
  disc: { ...(dark ? studioDisc(C) : { backgroundColor: C.card }), alignItems: 'center', justifyContent: 'center', overflow: 'hidden', ...Elevation.resting },
  plate: { backgroundColor: C.plate, backgroundImage: 'none' },
  name: { textAlign: 'center' },
}));
