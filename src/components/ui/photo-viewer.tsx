import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, { Extrapolation, interpolate, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { familyFor, Radius, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { landing, rubber, Spring, timed } from '@/lib/motion';
import { Text } from './text';

/** As close as it goes, and where a double tap takes it. */
const CLOSEST = 5;
const CLOSER = 2.5;
/** Between two photos, so that one never touches the next on its way. */
const GAP = 28;
/** Let go this far down, or thrown that way, it is put away. */
const AWAY = 150;

/** What one finger is doing: nothing yet, moving a photo that is larger than the screen, turning to the next, putting it away. */
type Hand = 'none' | 'move' | 'turn' | 'drop';

/** Held to its place, and past it only as far as rubber gives. */
const held = (at: number, most: number) => {
  'worklet';
  if (Math.abs(at) <= most) return at;
  return Math.sign(at) * (most + rubber(Math.abs(at) - most, 120));
};
const within = (at: number, most: number) => {
  'worklet';
  return Math.min(most, Math.max(-most, at));
};

/**
 * A part's photographs, the whole screen for them.
 *
 * A part is recognised by its details — the shape of a clip, how many teeth,
 * the figure cast in the metal — so the photo comes as close as it is asked
 * to: two fingers, wherever they are put, with the point between them staying
 * between them; a double tap to go closer there and again to come back; one
 * finger to look around, to turn to the next photo, or to pull it down and
 * away. Everything follows the hand on the UI thread and goes on at the speed
 * it is let go at (lib/motion).
 *
 * None of it is the only way: a cross closes it, the row of small photos
 * turns to any of them, and the phone's own back does too.
 *
 * On the photo's own ground: shot on white, it stands on white by day.
 */
export function PhotoViewer({ photos, start, label, onClose }: { photos: string[]; start: number; label: string; onClose: (index: number) => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [index, setIndex] = useState(start);

  const open = useSharedValue(0);
  const now = useSharedValue(start);
  const strip = useSharedValue(-start * (width + GAP));
  // The photo in front: how large, and how far from the middle.
  const scale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  // As it is put away.
  const drop = useSharedValue(0);
  const aside = useSharedValue(0);
  // Its size on the screen at 1, by its own shape: how far it can be moved depends on it.
  const wide = useSharedValue(width);
  const tall = useSharedValue(width);
  const shapes = useRef<Record<number, number>>({});
  const measure = useCallback(
    (i: number) => {
      const shape = shapes.current[i] ?? 1;
      wide.set(Math.min(width, height * shape));
      tall.set(Math.min(height, width / shape));
    },
    [width, height, wide, tall],
  );

  const hand = useSharedValue<Hand>('none');
  const pinching = useSharedValue(false);
  const from = useSharedValue({ x: 0, y: 0, dx: 0, dy: 0 });
  // The point of the photo under the two fingers, and how large it was when they took it.
  const grip = useSharedValue({ x: 0, y: 0, scale: 1 });
  const hint = useSharedValue(0);

  useEffect(() => {
    open.set(withSpring(1, Spring.smooth));
    hint.set(withSequence(withDelay(500, withTiming(1, timed(260))), withDelay(2200, withTiming(0, timed(400)))));
  }, [open, hint]);

  // The phone turned, or another photo: it stands in the middle again.
  useEffect(() => {
    measure(now.get());
    strip.set(-now.get() * (width + GAP));
  }, [width, measure, now, strip]);

  const turned = useCallback(
    (i: number) => {
      setIndex(i);
      measure(i);
    },
    [measure],
  );
  const turnTo = (i: number) => {
    now.set(i);
    strip.set(withSpring(-i * (width + GAP), Spring.smooth));
    scale.set(1);
    x.set(0);
    y.set(0);
    turned(i);
  };
  const gone = useCallback(() => onClose(now.get()), [onClose, now]);
  const close = () => {
    open.set(
      withTiming(0, timed(220), (done) => {
        if (done) runOnJS(gone)();
      }),
    );
  };

  /** Back inside its limits, at this size, going on at the speed it had. */
  const rest = (to: number, vx = 0, vy = 0) => {
    'worklet';
    const mx = Math.max(0, (wide.get() * to - width) / 2);
    const my = Math.max(0, (tall.get() * to - height) / 2);
    if (scale.get() !== to) scale.set(withSpring(to, Spring.smooth));
    x.set(withSpring(within(landing(x.get(), vx), mx), { ...Spring.smooth, velocity: vx }));
    y.set(withSpring(within(landing(y.get(), vy), my), { ...Spring.smooth, velocity: vy }));
  };

  const pan = usePanGesture({
    onActivate: () => {
      hand.set('none');
    },
    onUpdate: (e) => {
      if (pinching.get()) return;
      if (hand.get() === 'none') {
        const larger = scale.get() > 1.01;
        // Which way it is going is not known from its first point.
        if (!larger && Math.abs(e.translationX) < 3 && Math.abs(e.translationY) < 3) return;
        hand.set(larger ? 'move' : Math.abs(e.translationY) > Math.abs(e.translationX) ? 'drop' : 'turn');
        from.set({ x: larger ? x.get() : strip.get(), y: y.get(), dx: e.translationX, dy: e.translationY });
      }
      const dx = e.translationX - from.get().dx;
      const dy = e.translationY - from.get().dy;
      if (hand.get() === 'move') {
        x.set(held(from.get().x + dx, Math.max(0, (wide.get() * scale.get() - width) / 2)));
        y.set(held(from.get().y + dy, Math.max(0, (tall.get() * scale.get() - height) / 2)));
      } else if (hand.get() === 'turn') {
        const at = from.get().x + dx;
        const end = -(photos.length - 1) * (width + GAP);
        strip.set(at > 0 ? rubber(at, 160) : at < end ? end - rubber(end - at, 160) : at);
      } else {
        drop.set(dy >= 0 ? dy : -rubber(-dy, 80));
        aside.set(dx);
      }
    },
    onDeactivate: (e) => {
      const was = hand.get();
      hand.set('none');
      if (pinching.get()) return;
      if (was === 'move') return rest(scale.get(), e.velocityX, e.velocityY);
      if (was === 'turn') {
        const step = width + GAP;
        const asked = Math.round(-landing(strip.get(), e.velocityX) / step);
        const next = Math.min(photos.length - 1, Math.max(0, Math.min(now.get() + 1, Math.max(now.get() - 1, asked))));
        strip.set(withSpring(-next * step, { ...Spring.smooth, velocity: e.velocityX }));
        if (next !== now.get()) {
          now.set(next);
          runOnJS(turned)(next);
        }
        return;
      }
      if (was === 'drop' && landing(drop.get(), e.velocityY) > AWAY) {
        drop.set(withSpring(height, { ...Spring.leave, velocity: Math.max(e.velocityY, 400) }));
        open.set(
          withTiming(0, timed(240), (done) => {
            if (done) runOnJS(gone)();
          }),
        );
        return;
      }
      drop.set(withSpring(0, { ...Spring.smooth, velocity: e.velocityY }));
      aside.set(withSpring(0, { ...Spring.smooth, velocity: e.velocityX }));
    },
  });

  const pinch = usePinchGesture({
    onActivate: (e) => {
      pinching.set(true);
      hint.set(withTiming(0, timed(160)));
      // Half way to the next photo, or down: the second finger says it stays.
      strip.set(withSpring(-now.get() * (width + GAP), Spring.smooth));
      drop.set(withSpring(0, Spring.smooth));
      aside.set(withSpring(0, Spring.smooth));
      const s = scale.get();
      grip.set({ x: (e.focalX - width / 2 - x.get()) / s, y: (e.focalY - height / 2 - y.get()) / s, scale: s });
    },
    onUpdate: (e) => {
      const asked = grip.get().scale * e.scale;
      const s = asked < 1 ? 1 - rubber((1 - asked) * 300, 90) / 300 : asked > CLOSEST ? CLOSEST + rubber((asked - CLOSEST) * 100, 90) / 100 : asked;
      scale.set(s);
      x.set(e.focalX - width / 2 - grip.get().x * s);
      y.set(e.focalY - height / 2 - grip.get().y * s);
    },
    onDeactivate: () => {
      pinching.set(false);
      // The finger that stays goes on from here.
      hand.set('none');
      rest(Math.min(CLOSEST, Math.max(1, scale.get())));
    },
  });

  const twice = useTapGesture({
    numberOfTaps: 2,
    onActivate: (e) => {
      hint.set(withTiming(0, timed(160)));
      if (scale.get() > 1.1) return rest(1);
      const mx = Math.max(0, (wide.get() * CLOSER - width) / 2);
      const my = Math.max(0, (tall.get() * CLOSER - height) / 2);
      scale.set(withSpring(CLOSER, Spring.smooth));
      x.set(withSpring(within((width / 2 - e.x) * (CLOSER - 1), mx), Spring.smooth));
      y.set(withSpring(within((height / 2 - e.y) * (CLOSER - 1), my), Spring.smooth));
    },
  });
  const all = useSimultaneousGestures(pan, pinch, twice);

  const ground = useAnimatedStyle(() => ({ opacity: open.get() * interpolate(drop.get(), [0, height * 0.5], [1, 0.25], Extrapolation.CLAMP) }));
  const stage = useAnimatedStyle(() => ({
    opacity: Math.min(1, open.get() * 1.3),
    transform: [
      { translateX: aside.get() },
      { translateY: drop.get() },
      { scale: (0.94 + open.get() * 0.06) * interpolate(drop.get(), [0, height * 0.6], [1, 0.72], Extrapolation.CLAMP) },
    ],
  }));
  const row = useAnimatedStyle(() => ({ transform: [{ translateX: strip.get() }] }));
  // What is not the photo steps back while it is put away.
  const controls = useAnimatedStyle(() => ({ opacity: open.get() * interpolate(drop.get(), [0, 80], [1, 0], Extrapolation.CLAMP) }));
  const said = useAnimatedStyle(() => ({ opacity: hint.get() }));

  return (
    <Modal visible transparent animationType="none" onRequestClose={close} statusBarTranslucent>
      {/* VoiceOver keeps to this page, and its own gesture for going back closes it. */}
      <GestureHandlerRootView style={styles.root} accessibilityViewIsModal onAccessibilityEscape={close}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.ground, ground]} />
        <GestureDetector gesture={all}>
          <Animated.View style={[StyleSheet.absoluteFill, stage]} testID="photo-viewer">
            <Animated.View style={[styles.strip, { height }, row]}>
              {photos.map((uri, i) => (
                <Slide
                  key={uri}
                  uri={uri}
                  i={i}
                  now={now}
                  scale={scale}
                  x={x}
                  y={y}
                  width={width}
                  height={height}
                  label={photos.length > 1 ? `${label}, ${i + 1} / ${photos.length}` : label}
                  onShape={(shape) => {
                    shapes.current[i] = shape;
                    if (i === index) measure(i);
                  }}
                />
              ))}
            </Animated.View>
          </Animated.View>
        </GestureDetector>

        <Animated.View style={[styles.top, { top: insets.top + Spacing.two }, controls]} pointerEvents="box-none">
          {photos.length > 1 ? (
            <View style={styles.count} accessible={false}>
              <Text style={[styles.countText, { fontFamily: familyFor('bodySemi', false) }]}>{`${index + 1} / ${photos.length}`}</Text>
            </View>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('product.zoomClose')}
            onPress={close}
            style={({ pressed }) => [styles.close, rtl ? { left: Spacing.three } : { right: Spacing.three }, pressed && { backgroundColor: C.surfacePressed }]}
            testID="photo-close"
          >
            <Feather name="x" size={22} color={C.text} />
          </Pressable>
        </Animated.View>

        <Animated.View style={[styles.foot, { bottom: insets.bottom + Spacing.three }, controls]} pointerEvents="box-none">
          <Animated.View style={[styles.hint, said]} pointerEvents="none">
            <Text style={[styles.hintText, { fontFamily: familyFor('bodyMedium', rtl) }]}>{t('product.pinch')}</Text>
          </Animated.View>
          {photos.length > 1 ? (
            <View style={styles.small}>
              {photos.map((uri, i) => (
                <Pressable key={uri} accessibilityRole="button" accessibilityLabel={`${label}, ${i + 1} / ${photos.length}`} accessibilityState={{ selected: i === index }} onPress={() => turnTo(i)} style={[styles.thumb, i === index && styles.thumbOn]}>
                  <Image source={{ uri }} style={[styles.thumbPhoto, i !== index && styles.thumbOff]} contentFit="contain" />
                </Pressable>
              ))}
            </View>
          ) : null}
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

function Slide({
  uri,
  i,
  now,
  scale,
  x,
  y,
  width,
  height,
  label,
  onShape,
}: {
  uri: string;
  i: number;
  now: SharedValue<number>;
  scale: SharedValue<number>;
  x: SharedValue<number>;
  y: SharedValue<number>;
  width: number;
  height: number;
  label: string;
  /** Its width over its height, once it is known. */
  onShape: (shape: number) => void;
}) {
  const place = useAnimatedStyle(() => {
    const mine = now.get() === i;
    return { transform: [{ translateX: mine ? x.get() : 0 }, { translateY: mine ? y.get() : 0 }, { scale: mine ? scale.get() : 1 }] };
  });
  return (
    <Animated.View style={[{ width, height, marginRight: GAP }, place]}>
      <Image
        source={{ uri }}
        style={{ width, height }}
        contentFit="contain"
        accessibilityLabel={label}
        onLoad={(e) => {
          if (e.source.width && e.source.height) onShape(e.source.width / e.source.height);
        }}
      />
    </Animated.View>
  );
}

const useStyles = themed(({ C, dark, Elevation }) => ({
  root: { flex: 1, overflow: 'hidden' },
  // By day the white the photo was shot on, by night the black of the page.
  ground: { backgroundColor: dark ? C.background : C.plate },
  strip: { flexDirection: 'row' },
  top: { position: 'absolute', left: 0, right: 0, height: Tap.min, alignItems: 'center', justifyContent: 'center' },
  // On grounds of their own: a photo made larger passes under them, white by day and by night.
  count: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: Radius.pill, backgroundColor: C.slab },
  countText: { fontSize: 14, lineHeight: 19, color: C.textInverse },
  close: { position: 'absolute', top: 0, width: Tap.min, height: Tap.min, borderRadius: Tap.min / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface },
  foot: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: Spacing.three },
  hint: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, borderRadius: Radius.pill, backgroundColor: C.slab },
  hintText: { fontSize: 14, lineHeight: 19, color: C.textInverse },
  small: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, paddingHorizontal: Spacing.three },
  // A ring round the one in front, with the ground showing between: seen on white and on black.
  thumb: { width: 56, height: 56, borderRadius: 14, borderWidth: 2, borderColor: 'transparent', padding: 2, ...Elevation.resting },
  thumbOn: { borderColor: C.ink, backgroundColor: C.background },
  thumbPhoto: { flex: 1, borderRadius: 10, backgroundColor: C.plate },
  thumbOff: { opacity: 0.62 },
}));
