import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ProductDetail } from '@/api/product';
import { PartImage } from '@/components/ui/part-image';
import { Text } from '@/components/ui/text';
import { Veil } from '@/components/ui/veil';
import { ZOOMS, ZoomTo } from '@/components/ui/zoom';
import { API_BASE_URL } from '@/constants/config';
import { Brand, familyFor, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { formatDT } from '@/lib/format';
import { Spring } from '@/lib/motion';

/** The header the page runs under, below the clock: UIKit's bar, Material's, and the browser's. */
const HEADER = Platform.select({ ios: 44, android: 56, default: 64 });
/** The car's line, the part's own room, and what the sheet takes of it. */
const CAR = 68;
const ROOM = 236;
export const OVERLAP = Radius.sheet;

export function useStage() {
  const insets = useSafeAreaInsets();
  const top = insets.top + HEADER;
  const height = top + CAR + ROOM + OVERLAP;
  // The page has moved this far when its sheet meets the header.
  return { top, height, met: height - OVERLAP - top };
}

/**
 * The head of a part's page: the part on a lit studio floor, edge to edge and
 * up under the clock, and the page a sheet that comes up over it.
 *
 * It has depth because it moves at its own pace: the light stays, the part
 * goes slower than the page and settles back as the sheet covers it; pulled
 * down, it comes forward. The car the page is judged against (`children`)
 * lies over it, under the header.
 *
 * A photograph the shop uploaded was shot on white, and gets white: the whole
 * stage by day, a plate of its own by night.
 *
 * The light is on before the part is there (`product` null, while the shop
 * answers): the part arrives on it, and nothing blinks.
 */
export function ProductStage({ product, y, children }: { product: ProductDetail | null; y: SharedValue<number>; children: ReactNode }) {
  const { dark } = useTheme();
  const styles = useStyles();
  const { top, height } = useStage();
  const photos = Boolean(product?.gallery.length);

  // Where the system brings the part here itself, it is already in its place.
  const come = useSharedValue(ZOOMS ? 1 : 0);
  useEffect(() => {
    come.set(withSpring(1, Spring.travel));
  }, [come]);
  const back = useAnimatedStyle(() => ({ transform: [{ translateY: Math.min(0, y.get()) }] }));
  const part = useAnimatedStyle(() => {
    const p = y.get();
    return {
      opacity: Math.min(1, come.get() * 1.6) * interpolate(p, [ROOM * 0.35, ROOM * 1.15], [1, 0], Extrapolation.CLAMP),
      transform: [
        { translateY: p > 0 ? p * 0.42 : p * 0.5 },
        { scale: (0.9 + come.get() * 0.1) * interpolate(p, [-240, 0, ROOM], [1.3, 1, 0.82], Extrapolation.CLAMP) },
      ],
    };
  });

  return (
    <View style={{ height }}>
      <Animated.View style={[styles.light, photos && !dark && styles.white, back]} pointerEvents="none" />
      <View style={[styles.column, { paddingTop: top + Spacing.one }]}>
        <View style={{ height: CAR - Spacing.one }}>{children}</View>
        <Animated.View style={[styles.room, part]}>
          <ZoomTo style={styles.target}>{product ? <Gallery product={product} /> : null}</ZoomTo>
        </Animated.View>
      </View>
    </View>
  );
}

/** Behind the header once the page has slid under it. */
export function ProductVeil({ y }: { y: SharedValue<number> }) {
  const { met } = useStage();
  const shown = useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [met - 26, met], [0, 1], Extrapolation.CLAMP) }));
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, shown]}>
      <Veil />
    </Animated.View>
  );
}

/** And in it, what one would scroll back up for: which part, and how much. */
export function ProductHeading({ product, y }: { product: ProductDetail; y: SharedValue<number> }) {
  const styles = useStyles();
  const { rtl } = useI18n();
  const { met } = useStage();
  const shown = useAnimatedStyle(() => ({
    opacity: interpolate(y.get(), [met + 92, met + 128], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(y.get(), [met + 92, met + 128], [8, 0], Extrapolation.CLAMP) }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.heading, shown]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Text numberOfLines={1} style={[styles.headingName, { fontFamily: familyFor('bodyMedium', rtl) }]}>
        {product.name}
      </Text>
      <Text numberOfLines={1} style={[styles.headingPrice, { fontFamily: familyFor('headingStrong', rtl) }]}>
        {formatDT(product.price)}
      </Text>
    </Animated.View>
  );
}

/**
 * The part itself — a photograph when the shop uploaded one, otherwise the
 * family's picture, labelled as such so a screen reader does not describe it
 * as a photo of this part.
 */
function Gallery({ product }: { product: ProductDetail }) {
  const styles = useStyles();
  const { t } = useI18n();
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const [zoomed, setZoomed] = useState<string | null>(null);
  const slide = Math.min(width, MaxContentWidth) - Spacing.three * 2;

  if (product.gallery.length === 0) {
    return (
      <View style={styles.drawing} accessible accessibilityRole="image" accessibilityLabel={t('product.illustration', { family: product.family.name })}>
        <PartImage slug={product.familySlug} size={ROOM - Spacing.two} tagIllustration />
      </View>
    );
  }

  return (
    <View>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / slide))}
        // A ScrollView's own style must not carry alignItems/justifyContent —
        // React Native throws on it (that crashed every product with photos).
        style={[styles.photos, { width: slide }]}
      >
        {product.gallery.map((src) => (
          // Tap for the photo full screen — a part is chosen by its details.
          <Pressable key={src} accessibilityRole="imagebutton" accessibilityLabel={product.name} onPress={() => setZoomed(src)}>
            <Image source={{ uri: `${API_BASE_URL}${src}` }} style={{ width: slide, height: ROOM - Spacing.three }} contentFit="contain" transition={150} />
          </Pressable>
        ))}
      </ScrollView>
      {product.gallery.length > 1 ? (
        <View style={styles.dots} accessible accessibilityLabel={`${index + 1} / ${product.gallery.length}`}>
          {product.gallery.map((src, i) => (
            <View key={src} style={[styles.dot, i === index && styles.dotOn]} />
          ))}
        </View>
      ) : null}
      <Modal visible={zoomed !== null} transparent animationType="fade" onRequestClose={() => setZoomed(null)}>
        <View style={styles.zoom}>
          <ScrollView
            maximumZoomScale={4}
            minimumZoomScale={1}
            centerContent
            contentContainerStyle={styles.zoomContent}
            showsHorizontalScrollIndicator={false}
            showsVerticalScrollIndicator={false}
          >
            {zoomed ? <Image source={{ uri: `${API_BASE_URL}${zoomed}` }} style={{ width, height: width }} contentFit="contain" /> : null}
          </ScrollView>
          <Pressable accessibilityRole="button" accessibilityLabel={t('product.zoomClose')} onPress={() => setZoomed(null)} hitSlop={12} style={styles.zoomClose}>
            <Feather name="x" size={26} color={Brand.white} />
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}

const useStyles = themed(({ C }) => ({
  // Taller than the stage, so a page pulled down shows more light and no edge.
  light: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: -300,
    bottom: 0,
    backgroundColor: C.stage,
    backgroundImage: `radial-gradient(ellipse 78% 34% at 50% 74%, ${C.stageLight} 0%, ${C.stage} 100%)`,
  } as object,
  white: { backgroundColor: C.plate, backgroundImage: 'none' } as object,
  column: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: Spacing.three },
  room: { height: ROOM },
  target: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  drawing: { alignItems: 'center', justifyContent: 'center' },
  photos: { height: ROOM - Spacing.three, borderRadius: Radius.card, backgroundColor: C.plate, overflow: 'hidden' },
  dots: { flexDirection: 'row', alignSelf: 'center', gap: 6, paddingTop: Spacing.two },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.switchOff },
  dotOn: { width: 18, backgroundColor: C.ink },
  heading: { alignItems: 'center', maxWidth: 190 },
  headingName: { fontSize: 12, lineHeight: 15, color: C.textMuted },
  headingPrice: { fontSize: 15, lineHeight: 20, color: C.text },
  zoom: { flex: 1, backgroundColor: 'rgba(0,0,0,0.96)' },
  zoomContent: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  zoomClose: { position: 'absolute', top: 48, right: 20, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)' },
}));
