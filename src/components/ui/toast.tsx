import { Feather } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, useWindowDimensions, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { Brand, familyFor, IconSize, MaxContentWidth, Spacing, Tap, ZIndex } from '@/constants/theme';
import { useFootRoom } from '@/hooks/use-foot-room';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { Ease, landing, Move, rubber, Spring, timed } from '@/lib/motion';
import { useToast, type Toast } from '@/store/toast';
import { DrawnTick } from './drawn-tick';
import { Text } from './text';

/** Long enough to read a short sentence twice; longer when there is a button to reach. */
const PLAIN_MS = 2800;
const WITH_ACTION_MS = 5000;

/** The drop it comes as, and goes as. */
const DROP = 54;
/** From where it comes, under its place. */
const BELOW = 92;
/** It is there before it opens, and it has closed, or nearly, before it falls. */
const OPENS_AFTER = 170;
const CLOSES = 210;
const FALLS_AFTER = 140;
const FALLS = 230;

/**
 * The one toast, drawn once at the root.
 *
 * It comes up as a drop and opens into its words: first that something has
 * happened, with the tick being written, then what. It goes the way it came,
 * and pushed down it goes at once. One that follows another takes its place
 * without the drop: the same pill, and it gives a little.
 *
 * Dark, not green, even for good news: a green slab at the bottom of the
 * screen reads as an alert, and this is a receipt. What goes into the basket
 * has a bar of its own (components/basket-bar).
 *
 * It sits over the tab bar, or over the page's own bar where that is taller
 * (hooks/use-foot-room), and is as wide as what it says.
 *
 * Announced to the screen reader, because a toast is otherwise invisible to
 * someone who cannot see it slide in; and it does not steal focus, because a
 * customer halfway through a list should not be yanked to the bottom of it.
 */
export function ToastHost() {
  const toast = useToast((s) => s.toast);
  // What is drawn: it stays while the toast leaves.
  const [shown, setShown] = useState<Toast | null>(null);
  if (toast && toast !== shown) setShown(toast);
  return shown ? <Message toast={shown} leaving={!toast} onGone={() => setShown(null)} /> : null;
}

function Message({ toast, leaving, onGone }: { toast: Toast; leaving: boolean; onGone: () => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  const screen = useWindowDimensions();
  const hide = useToast((s) => s.hide);
  const { room } = useFootRoom();
  const most = Math.min(screen.width - Spacing.three * 2, MaxContentWidth - Spacing.five);

  useEffect(() => {
    if (leaving) return;
    AccessibilityInfo.announceForAccessibility(toast.message);
    const timer = setTimeout(() => hide(toast.id), toast.action ? WITH_ACTION_MS : PLAIN_MS);
    return () => clearTimeout(timer);
  }, [toast, leaving, hide]);

  // As wide and as tall as its words, which are laid out once and never again: it opens over them.
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const ready = size !== null;
  const width = size?.width ?? DROP;
  const up = useSharedValue(0);
  const open = useSharedValue(0);
  const wide = useSharedValue(DROP);
  const drag = useSharedValue(0);
  const tick = useSharedValue(0);
  const give = useSharedValue(1);

  useEffect(() => {
    if (!ready) return;
    if (!leaving) {
      drag.set(0);
      up.set(withSpring(1, Spring.bouncy));
      open.set(withDelay(OPENS_AFTER, withSpring(1, Spring.bouncy)));
      return;
    }
    open.set(withTiming(0, timed(CLOSES, Ease.inOut)));
    up.set(
      withDelay(
        FALLS_AFTER,
        withTiming(0, timed(FALLS, Ease.leave), (done) => {
          // Not when another message has come and caught it on its way.
          if (done) runOnJS(onGone)();
        }),
      ),
    );
    // Once each way.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, leaving]);

  const measured = useRef(false);
  useEffect(() => {
    if (!ready) return;
    wide.set(measured.current ? withSpring(width, Spring.smooth) : width);
    measured.current = true;
  }, [ready, width, wide]);

  // Another message in the same pill: its tick is written again.
  const first = useRef(true);
  useEffect(() => {
    tick.set(0);
    tick.set(withDelay(first.current ? OPENS_AFTER : 0, withTiming(1, timed(300, Ease.inOut))));
    if (!first.current) give.set(withSequence(withSpring(1.035, Spring.press), withSpring(1, Spring.bouncy)));
    first.current = false;
  }, [toast.id, tick, give]);

  const lift = useAnimatedStyle(() => ({
    opacity: Math.min(1, up.get() * 3),
    transform: [{ translateY: (1 - up.get()) * BELOW + drag.get() }, { scale: (0.5 + 0.5 * up.get()) * give.get() }],
  }));
  const pill = useAnimatedStyle(() => ({ width: DROP + (wide.get() - DROP) * Math.max(0, open.get()) }));
  const words = useAnimatedStyle(() => {
    const out = Math.min(1, Math.max(0, open.get()));
    return { opacity: Math.max(0, out * 2 - 1), transform: [{ translateX: (rtl ? 1 : -1) * (1 - out) * 14 }] };
  });
  const sign = useAnimatedStyle(() => ({ transform: [{ scale: 0.7 + 0.3 * Math.min(1, tick.get() * 2) }] }));

  const pan = usePanGesture({
    activeOffsetY: [-10, 8],
    failOffsetX: [-20, 20],
    onUpdate: (e) => drag.set(e.translationY > 0 ? e.translationY : -rubber(-e.translationY, 24)),
    onDeactivate: (e) => {
      if (landing(drag.get(), e.velocityY) > 30) runOnJS(hide)(toast.id);
      else drag.set(withSpring(0, Spring.snappy));
    },
  });

  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const end = toast.action ? Spacing.one : Spacing.three + Spacing.one;
  return (
    <View pointerEvents="box-none" style={[styles.layer, { bottom: room + Spacing.two }]}>
      <GestureHandlerRootView style={styles.hand}>
        <GestureDetector gesture={pan}>
          <Animated.View accessibilityLiveRegion="polite" style={[styles.lift, lift]} testID="toast">
            <Animated.View style={[styles.pill, { height: size?.height ?? DROP }, pill]}>
              <View style={[styles.room, { width: most }, rtl ? styles.fromRight : styles.fromLeft]}>
                <View
                  onLayout={(e) => {
                    const { width: w, height: h } = e.nativeEvent.layout;
                    setSize((was) => (was && Math.abs(was.width - w) < 0.5 && Math.abs(was.height - h) < 0.5 ? was : { width: w, height: h }));
                  }}
                  style={[styles.content, row, { maxWidth: most }]}
                >
                  <View style={styles.sign}>
                    {toast.tone === 'neutral' ? (
                      <Animated.View style={sign}>
                        <Feather name="info" size={IconSize.large} color={C.onDarkMuted} />
                      </Animated.View>
                    ) : (
                      <Animated.View style={[styles.disc, sign]}>
                        <DrawnTick size={22} color={C.onAccent} weight={3.2} done={tick} />
                      </Animated.View>
                    )}
                  </View>
                  <Animated.View style={[styles.words, rtl ? { marginLeft: end } : { marginRight: end }, words]}>
                    <Animated.View key={toast.id} entering={Move.comes}>
                      <Text variant="body" tone={C.textInverse} numberOfLines={2}>
                        {toast.message}
                      </Text>
                    </Animated.View>
                  </Animated.View>
                  {toast.action ? (
                    <Animated.View style={words}>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          hide(toast.id);
                          toast.action?.onPress();
                        }}
                        style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
                      >
                        <Text style={{ fontFamily: familyFor('display', rtl), fontSize: 15, lineHeight: 20, color: Brand.gold400 }}>{toast.action.label}</Text>
                      </Pressable>
                    </Animated.View>
                  ) : null}
                </View>
              </View>
            </Animated.View>
          </Animated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </View>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  layer: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: ZIndex.toast },
  // As big as the pill and no bigger: what is beside it is still the page's.
  hand: { flexGrow: 0, flexShrink: 0 },
  lift: { borderRadius: DROP / 2, ...Elevation.lifted },
  pill: { minHeight: DROP, borderRadius: DROP / 2, overflow: 'hidden', backgroundColor: C.slab },
  room: { position: 'absolute', top: 0 },
  fromLeft: { left: 0, alignItems: 'flex-start' },
  fromRight: { right: 0, alignItems: 'flex-end' },
  content: { alignItems: 'center', minHeight: DROP },
  sign: { width: DROP, height: DROP, alignItems: 'center', justifyContent: 'center' },
  disc: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: C.accent },
  words: { flexShrink: 1, paddingVertical: Spacing.two },
  action: { minHeight: Tap.min, paddingHorizontal: Spacing.three, justifyContent: 'center', borderRadius: Tap.min / 2, marginHorizontal: 5 },
  actionPressed: { backgroundColor: C.slabPressed },
}));
