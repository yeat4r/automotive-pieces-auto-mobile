import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type HostInstance, type ScrollViewInstance } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePinchGesture } from 'react-native-gesture-handler';
import Animated, { Extrapolation, interpolate, runOnJS, useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ProductDetail } from '@/api/product';
import { PartImage } from '@/components/ui/part-image';
import { PhotoViewer } from '@/components/ui/photo-viewer';
import { Text } from '@/components/ui/text';
import { Veil } from '@/components/ui/veil';
import { ZOOMS, ZoomTo } from '@/components/ui/zoom';
import { API_BASE_URL } from '@/constants/config';
import { familyFor, MaxContentWidth, Radius, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { formatDT } from '@/lib/format';
import { PICTURE, Spring } from '@/lib/motion';
import { HELD } from '@/lib/text-size';

/** The header the page runs under, below the clock: UIKit's bar, Material's, and the browser's. */
const HEADER = Platform.select({ ios: 44, android: 56, default: 64 });
/**
 * The car's line, the part's own room, and what the sheet takes of it. The
 * room is what leaves the verdict against their car whole above the purchase
 * bar when the page opens, on an iPhone of 844: it is the one answer the
 * page cannot be bought from without.
 */
const CAR = 64;
const ROOM = { tall: 196, short: 156 };
export const OVERLAP = Radius.sheet;

export function useStage() {
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const room = screen.height < 740 ? ROOM.short : ROOM.tall;
  const top = insets.top + HEADER;
  const height = top + CAR + room + OVERLAP;
  // The page has moved this far when its sheet meets the header.
  return { top, room, height, met: height - OVERLAP - top };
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
 * answers): the part arrives on it, and nothing blinks. `picture` is where it
 * stands: what flies to the basket leaves from there.
 */
export function ProductStage({ product, y, picture, children }: { product: ProductDetail | null; y: SharedValue<number>; picture?: Ref<HostInstance>; children: ReactNode }) {
  const { dark } = useTheme();
  const styles = useStyles();
  const { top, room, height } = useStage();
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
      opacity: Math.min(1, come.get() * 1.6) * interpolate(p, [room * 0.35, room * 1.15], [1, 0], Extrapolation.CLAMP),
      transform: [
        { translateY: p > 0 ? p * 0.42 : p * 0.5 },
        { scale: (0.9 + come.get() * 0.1) * interpolate(p, [-240, 0, room], [1.3, 1, 0.82], Extrapolation.CLAMP) },
      ],
    };
  });

  return (
    <View style={{ height }}>
      <Animated.View style={[styles.light, photos && !dark && styles.white, back]} pointerEvents="none" />
      <View style={[styles.column, { paddingTop: top + Spacing.one }]}>
        <View style={{ height: CAR - Spacing.one }}>{children}</View>
        <Animated.View style={[{ height: room }, part]}>
          <View ref={picture} collapsable={false} style={styles.target}>
            <ZoomTo style={styles.target}>{product ? <Gallery product={product} /> : null}</ZoomTo>
          </View>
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

/** What the header keeps for the way back: UIKit's button and its margin, or the arrow of the other two. */
const WAY_BACK = Platform.select({ ios: 68, default: 56 });

/**
 * And in it, what one would scroll back up for: which part, and how much.
 *
 * Its place is what the way back and the buttons (`buttons`, their width)
 * leave between them. In the middle of the screen, as it was first, a name
 * went on under the camera.
 */
export function ProductHeading({ product, y, buttons }: { product: ProductDetail; y: SharedValue<number>; buttons: number }) {
  const styles = useStyles();
  const { rtl } = useI18n();
  const { width } = useWindowDimensions();
  const { met } = useStage();
  const room = Math.min(width - WAY_BACK - buttons, 340);
  const shown = useAnimatedStyle(() => ({
    opacity: interpolate(y.get(), [met + 92, met + 128], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(y.get(), [met + 92, met + 128], [8, 0], Extrapolation.CLAMP) }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.heading, { maxWidth: room, alignItems: Platform.OS === 'ios' ? 'center' : rtl ? 'flex-end' : 'flex-start' }, shown]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="product-heading">
      <Text numberOfLines={1} maxFontSizeMultiplier={HELD} style={[styles.headingName, { fontFamily: familyFor('bodyMedium', rtl) }]}>
        {product.name}
      </Text>
      <Text numberOfLines={1} maxFontSizeMultiplier={HELD} style={[styles.headingPrice, { fontFamily: familyFor('headingStrong', rtl) }]}>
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
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  // The photo the whole screen is given to, and which one it opens on.
  const [full, setFull] = useState<number | null>(null);
  const strip = useRef<ScrollViewInstance>(null);
  const slide = Math.min(width, MaxContentWidth) - Spacing.three * 2;
  const tall = useStage().room - Spacing.three;
  // Two fingers on the photo mean closer: it is given the screen to be close in.
  const open = () => setFull(index);
  const pinch = usePinchGesture({
    enabled: product.gallery.length > 0,
    onActivate: () => {
      runOnJS(open)();
    },
  });

  if (product.gallery.length === 0) {
    return (
      <View style={styles.drawing} accessible accessibilityRole="image" accessibilityLabel={t('product.illustration', { family: product.family.name || product.name })}>
        <PartImage slug={product.familySlug} size={tall + Spacing.two} tagIllustration />
      </View>
    );
  }

  return (
    <View>
      <GestureHandlerRootView style={styles.plain}>
        <GestureDetector gesture={pinch}>
          <View style={{ width: slide }}>
            <ScrollView
              ref={strip}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / slide))}
              // A ScrollView's own style must not carry alignItems/justifyContent —
              // React Native throws on it (that crashed every product with photos).
              style={[styles.photos, { width: slide, height: tall }]}
            >
              {product.gallery.map((src, i) => (
                // Tap for the photo full screen — a part is chosen by its details.
                <Pressable key={src} accessibilityRole="imagebutton" accessibilityLabel={product.name} onPress={() => setFull(i)}>
                  <Image source={{ uri: `${API_BASE_URL}${src}` }} style={{ width: slide, height: tall }} contentFit="contain" transition={PICTURE} />
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </GestureDetector>
      </GestureHandlerRootView>
      {/* That it can be made larger is said by a mark on it, not left to be found. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('product.zoomOpen')}
        onPress={open}
        style={({ pressed }) => [styles.larger, { top: tall - Tap.min }, rtl ? { left: 0 } : { right: 0 }, pressed && { opacity: 0.6 }]}
        testID="photo-open"
      >
        <View style={styles.largerDisc}>
          <Feather name="maximize-2" size={16} color={C.text} />
        </View>
      </Pressable>
      {product.gallery.length > 1 ? (
        <View style={styles.dots} accessible accessibilityLabel={`${index + 1} / ${product.gallery.length}`}>
          {product.gallery.map((src, i) => (
            <View key={src} style={[styles.dot, i === index && styles.dotOn]} />
          ))}
        </View>
      ) : null}
      {full !== null ? (
        <PhotoViewer
          photos={product.gallery.map((src) => `${API_BASE_URL}${src}`)}
          start={full}
          label={product.name}
          onClose={(at) => {
            // The page is left on the photo that was being looked at.
            setFull(null);
            setIndex(at);
            strip.current?.scrollTo({ x: at * slide, animated: false });
          }}
        />
      ) : null}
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
  target: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  drawing: { alignItems: 'center', justifyContent: 'center' },
  photos: { borderRadius: Radius.card, backgroundColor: C.plate, overflow: 'hidden' },
  dots: { flexDirection: 'row', alignSelf: 'center', gap: 6, paddingTop: Spacing.two },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.switchOff },
  dotOn: { width: 18, backgroundColor: C.ink },
  // Beside the arrow, whichever side it is on; in the middle of its place on the iPhone, whose bar centres it.
  heading: { justifyContent: 'center' },
  headingName: { fontSize: 12, lineHeight: 15, color: C.textMuted },
  headingPrice: { fontSize: 15, lineHeight: 20, color: C.text },
  // Only the photos: a root of its own as large as the page would take every touch on it.
  plain: { flexGrow: 0, flexShrink: 0 },
  larger: { position: 'absolute', width: Tap.min, height: Tap.min, alignItems: 'center', justifyContent: 'center' },
  largerDisc: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: C.stageCard },
}));
