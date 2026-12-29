import { BlurView } from 'expo-blur';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import type { Tabs } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  type SharedValue,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { LIVE_BLUR, useBlurTarget } from '@/components/blur-target';
import { LIQUID, LiquidBackdrop, LiquidGlass } from '@/components/liquid';
import { Text } from '@/components/ui/text';
import { Brand, familyFor, Spacing } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { feel } from '@/lib/haptics';
import { landing, Spring, timed } from '@/lib/motion';

type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

/** The bar itself, and the room around it. `TabBarHeight` in theme.ts is TOP + BAR + GAP. */
export const BAR = 66;
export const GAP = 12;
export const TOP = Spacing.one;
/**
 * The least room under the bar on Android. An iPhone keeps its home
 * indicator's 34pt there; an Android phone may report nothing at all.
 */
const LOW = 28;
/** iOS 26's own margin at the sides; a phone too narrow for it keeps 16. */
const SIDE = 21;
const NARROW = 360;
/** The pill's inset from the bar's edge, all round, at rest. */
const INSET = 4;
const PILL_H = BAR - INSET * 2;
const PILL_MAX_W = 96;
/** How far the pill swells into a lens while it moves: wider, and taller than the bar. */
const SWELL_X = 0.14;
const SWELL_Y = 0.3;
/** How much the lens magnifies what it passes over, at full swell. */
const MAGNIFY = 0.2;
/** A drop of glass: it runs, and gives a little where it stops. */
const RUN = { ...Spring.smooth, duration: 400, dampingRatio: 0.8 };
/** The lens's breath: out as it leaves, back into the pill as it lands — about half a second. */
const SWELL_IN = Spring.press;
const SWELL_OUT = { ...Spring.smooth, duration: 360, dampingRatio: 0.72 };
const LANDING = 170;
/** At this many points a frame it is as long and as thin as it gets. */
const FAST = 26;
const LONGER = 0.2;
const THINNER = 0.17;
/** What the liquid lens calls the bar it slides over. */
const BAR_BACKDROP = 'tab-bar';

/** Apple's own tab bar where the system has liquid glass (app/(tabs)/_layout); asked once. */
export const SYSTEM_TAB_BAR = Platform.OS === 'ios' && isLiquidGlassAvailable();

/**
 * The bar's footprint over the bottom of the screen: what a screen ending
 * under it must leave clear.
 *
 * Under the system's bar, iOS already counts the bar in the bottom safe-area
 * inset (about 83pt, not 34), so the inset is the whole footprint. Adding
 * our own bar's height on top of it left a hand's width of white between the
 * basket's "Commander" and the bar.
 */
export function tabBarFootprint(insetBottom: number) {
  if (SYSTEM_TAB_BAR) return insetBottom;
  return TOP + BAR + barLift(insetBottom);
}

/**
 * How far the drawn bar sits from the bottom of the screen.
 *
 * On an iPhone the inset is already generous (34pt), and the bar rests on it.
 * Android's is exactly its navigation — a line, or three buttons 48dp tall —
 * so a bar resting on it touched the buttons (the owner, December 2026: "so
 * low in Android, unlike iPhone"). There it floats a gap above them.
 */
function barLift(insetBottom: number) {
  if (Platform.OS === 'ios') return Math.max(insetBottom, GAP);
  return Math.max(insetBottom + GAP, LOW);
}

/**
 * The tab bar where the phone has no liquid glass — Android, the web, iOS
 * before 26 — drawn after iOS 26's own (Apple Music): a floating frosted
 * capsule. On iOS 26 and later the system draws the real one
 * (app/(tabs)/_layout).
 *
 * ## The pill, and the lens it becomes
 *
 * At rest the open tab sits on a quiet pill inside the bar — no bigger than
 * the bar, no glass. Only while the selection moves does the pill swell into
 * a lens: white glass with a rim that catches colour, wider than its slot and
 * taller than the bar, magnifying each tab it passes over. When it lands it
 * shrinks back into the pill. A finger can also take hold of the bar and
 * slide: the lens swells under it, follows it, and the tab it is thrown at —
 * or let go over — opens. The faster it runs the longer and thinner it is
 * drawn, as a drop would be, and it is round again when it stops.
 *
 * All of that happens on the phone's drawing thread, the finger included:
 * the lens keeps up while the app is busy opening the tab it is going to.
 *
 * The bar is glass. On Android 13 and later it is liquid glass
 * (components/liquid), over the open tab's content (components/blur-target):
 * what scrolls under it shows through, softened, and bends at the bar's
 * edge; the lens bends the page, the bar and the tabs it passes over, their
 * colours parting a little at its corners. Android 12 blurs it live, with a
 * line of light along its top edge. Either way a soft shadow lies under
 * it — not the grey slab Android's elevation draws. On the web it is a
 * backdrop blur; on older Androids a near-opaque frost.
 *
 * ## What the hand feels (Android, and iPhones before 26)
 *
 * A tick when the open tab changes, a lighter one for each tab the lens
 * passes as a finger slides along the bar, and a soft catch when the finger
 * takes hold of it — the phone's own haptics (lib/haptics).
 *
 * ## Still said three ways
 *
 * The open tab is the lens (shape and place), the icon filling with the
 * shop's gold and the label going bold, and `accessibilityState.selected`
 * for the screen reader — never colour alone. Every label keeps the text's
 * own colour, black by day and near white by night, on glass that is smoked
 * with it. The springs follow the phone's reduced-motion setting, which
 * leaves the lens jumping straight to its tab.
 *
 * It floats over the screens. Content scrolls on under it; every tab screen
 * keeps the bar's footprint clear at its end (useTabBarSpace,
 * `tabBarFootprint`), and the basket's checkout bar sits above it.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab }: TabBarProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const { rtl } = useI18n();
  const [width, setWidth] = useState(0);
  const count = state.routes.length;
  const slot = width / count;
  // In Arabic the first tab is on the right: the lens counts from there.
  const visual = rtl ? count - 1 - state.index : state.index;
  const lensW = slot ? Math.min(PILL_MAX_W, slot - 2) : PILL_MAX_W;
  const x = useSharedValue(0);
  // 0 the pill at rest, 1 the lens in flight.
  const grow = useSharedValue(0);
  // How drawn out it is by its own speed.
  const pull = useSharedValue(0);
  // The tab the sliding lens is over, so each new one is felt once.
  const over = useSharedValue(-1);
  const placed = useRef<{ slot: number } | null>(null);
  // While a finger has the lens, and until the tab it was let go over has opened, it goes where the finger said.
  const held = useRef(false);
  // When a slide ended: the mouse that made it also clicks the tab it began on, and that is not a tap.
  const slid = useRef(0);

  const xFor = (v: number) => {
    'worklet';
    return v * slot + (slot - lensW) / 2;
  };

  useAnimatedReaction(
    () => x.get(),
    (now, before) => {
      if (before === null || now === before) return;
      const speed = Math.min(1, Math.abs(now - before) / FAST);
      // Followed rather than copied, and let go the moment nothing moves.
      pull.set(pull.get() + (speed - pull.get()) * 0.4);
      pull.set(withDelay(32, withTiming(0, timed(200))));
    },
  );

  useEffect(() => {
    if (!slot) return;
    const to = xFor(visual);
    if (held.current) {
      held.current = false;
      placed.current = { slot };
      return;
    }
    if (!placed.current || placed.current.slot !== slot) {
      // The first measure — or a turned phone — places the lens; after that it travels.
      x.set(to);
    } else if (Math.abs(x.get() - to) > 1) {
      x.set(withSpring(to, RUN));
      grow.set(withSequence(withSpring(1, SWELL_IN), withDelay(LANDING - 60, withSpring(0, SWELL_OUT))));
    }
    placed.current = { slot };
    // xFor reads slot and lensW, both listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visual, slot, lensW, x, grow]);

  const open = (index: number) => {
    const route = state.routes[index];
    const event = emitter.emit({
      type: 'tabPress',
      target: route.key,
      canPreventDefault: true,
    });
    if (state.index !== index && !event.defaultPrevented) {
      feel.tick();
      navigateToTab(route.key);
    }
  };

  // Sliding along the bar: the lens follows the finger and the tab under it
  // when let go is the one that opens. A tap never gets here — the move has
  // to be sideways and further than a wobble before the bar takes it from
  // the tab under the finger.
  const taken = () => {
    slid.current = Number.MAX_SAFE_INTEGER;
    feel.grab();
  };
  const arrived = (at: number) => {
    slid.current = Date.now();
    held.current = at !== visual;
    if (at !== visual) open(rtl ? count - 1 - at : at);
  };
  const pan = usePanGesture({
    enabled: slot > 0,
    activeOffsetX: [-10, 10],
    failOffsetY: [-16, 16],
    onActivate: () => {
      over.set(visual);
      grow.set(withSpring(1, SWELL_IN));
      runOnJS(taken)();
    },
    onUpdate: (e) => {
      x.set(Math.max(-4, Math.min(count * slot - lensW + 4, e.x - lensW / 2)));
      const under = Math.max(0, Math.min(count - 1, Math.floor(e.x / slot)));
      if (under === over.get()) return;
      over.set(under);
      runOnJS(feel.glide)();
    },
    onDeactivate: (e) => {
      // Where the throw would take it, one tab further than the finger at most.
      const here = Math.max(0, Math.min(count - 1, Math.floor(e.x / slot)));
      const there = Math.round((landing(x.get(), e.velocityX * 0.5) - (slot - lensW) / 2) / slot);
      const at = Math.max(0, Math.min(count - 1, Math.max(here - 1, Math.min(here + 1, there))));
      x.set(withSpring(xFor(at), { ...RUN, velocity: e.velocityX }));
      grow.set(withDelay(LANDING, withSpring(0, SWELL_OUT)));
      runOnJS(arrived)(at);
    },
  });

  const lens = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.get() },
      { scaleX: 1 + (SWELL_X + LONGER * pull.get()) * grow.get() },
      { scaleY: 1 + (SWELL_Y - THINNER * pull.get()) * grow.get() },
    ],
  }));
  const pillFill = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, 1 - grow.get())) }));
  const glass = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, grow.get())) }));

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: barLift(insets.bottom), paddingHorizontal: screen.width < NARROW ? Spacing.three : SIDE }]}>
      <View pointerEvents="box-none" style={styles.line}>
        <GestureHandlerRootView style={styles.hold}>
          <View style={styles.bar} accessibilityRole="tablist" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
            <Surface>
              <Skin />
              {width ? (
                <Animated.View pointerEvents="none" style={[styles.lens, { width: lensW }, lens]}>
                  <Animated.View style={[StyleSheet.absoluteFill, styles.pill, pillFill]} />
                  {LIQUID ? null : (
                    <Animated.View style={[StyleSheet.absoluteFill, glass]}>
                      <Lens width={lensW} />
                    </Animated.View>
                  )}
                </Animated.View>
              ) : null}
              <GestureDetector gesture={pan} touchAction="pan-y">
                <View style={[styles.row, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                  {state.routes.map((route, index) => {
                    const { options } = descriptors[route.key];
                    const label = typeof options.tabBarLabel === 'string' ? options.tabBarLabel : (options.title ?? route.name);
                    return (
                      <Tab
                        key={route.key}
                        label={label}
                        accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
                        testID={options.tabBarButtonTestID}
                        focused={state.index === index}
                        badge={options.tabBarBadge}
                        icon={options.tabBarIcon}
                        place={rtl ? count - 1 - index : index}
                        slot={slot}
                        lensW={lensW}
                        x={x}
                        grow={grow}
                        rtl={rtl}
                        onPress={() => {
                          if (Date.now() - slid.current > 300) open(index);
                        }}
                        onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
                      />
                    );
                  })}
                </View>
              </GestureDetector>
            </Surface>
            {LIQUID && width ? (
              <Animated.View pointerEvents="none" style={[styles.lens, { width: lensW }, lens]}>
                <Animated.View style={[StyleSheet.absoluteFill, styles.lensShadow, glass]} />
                <LiquidLens />
              </Animated.View>
            ) : null}
          </View>
        </GestureHandlerRootView>
      </View>
    </View>
  );
}

/** One tab: magnified by however much of the lens, in flight, is over it. */
function Tab({
  label,
  accessibilityLabel,
  testID,
  focused,
  badge,
  icon,
  place,
  slot,
  lensW,
  x,
  grow,
  rtl,
  onPress,
  onLongPress,
}: {
  label: string;
  accessibilityLabel: string;
  testID?: string;
  focused: boolean;
  badge?: string | number;
  icon?: (p: { focused: boolean; color: string; size: number }) => React.ReactNode;
  place: number;
  slot: number;
  lensW: number;
  x: SharedValue<number>;
  grow: SharedValue<number>;
  rtl: boolean;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const { C } = useTheme();
  const styles = useStyles();
  const magnified = useAnimatedStyle(() => {
    if (!slot) return {};
    const under = Math.max(0, 1 - Math.abs(x.get() + lensW / 2 - (place * slot + slot / 2)) / slot);
    return {
      transform: [{ scale: 1 + under * MAGNIFY * Math.max(0, grow.get()) }],
    };
  });

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      // The web build reads only the aria prop.
      aria-selected={focused}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.tab, pressed && !focused && styles.pressed]}
    >
      <Animated.View style={[styles.tabInner, magnified]}>
        <View style={styles.iconBox}>
          {icon?.({ focused, color: C.text, size: 24 })}
          {badge !== undefined ? (
            <View style={[styles.badge, rtl ? { left: -8 } : { right: -8 }]}>
              <Text maxFontSizeMultiplier={1.1} style={[styles.badgeText, { fontFamily: familyFor('display', rtl) }]}>{String(badge)}</Text>
            </View>
          ) : null}
        </View>
        <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={[styles.label, { fontFamily: familyFor(focused ? 'display' : 'bodyMedium', rtl) }]}>
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

/** The bar and its tabs, as something the liquid lens can bend. Elsewhere, just the bar and its tabs. */
function Surface({ children }: { children: ReactNode }) {
  if (!LIQUID) return <>{children}</>;
  return (
    <LiquidBackdrop backdropName={BAR_BACKDROP} style={StyleSheet.absoluteFill}>
      {children}
    </LiquidBackdrop>
  );
}

/**
 * The bar's material: liquid glass on Android 13 and later, the system's live
 * blur of the open tab on Android 12, lightened, with a line of light along
 * the top; elsewhere the frost.
 */
function Skin() {
  const { C, dark } = useTheme();
  const styles = useStyles();
  const target = useBlurTarget((s) => s.target);
  const page = useBlurTarget((s) => s.name);
  const behind = useMemo(() => (page ? [page] : []), [page]);
  if (LIQUID) {
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <LiquidGlass
          behind={behind}
          radius={BAR / 2}
          blur={8}
          saturation={1.5}
          refractionHeight={24}
          refractionAmount={24}
          tint={dark ? 'rgba(28,28,30,0.6)' : 'rgba(250,250,252,0.6)'}
          base={C.background}
          style={StyleSheet.absoluteFill}
        />
      </View>
    );
  }
  if (LIVE_BLUR && target) {
    return (
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.glassClip]}>
        <BlurView
          blurTarget={target}
          blurMethod="dimezisBlurViewSdk31Plus"
          tint={dark ? 'dark' : 'light'}
          intensity={70}
          blurReductionFactor={3.5}
          style={StyleSheet.absoluteFill}
        />
        <View style={[StyleSheet.absoluteFill, styles.glassEdge]} />
      </View>
    );
  }
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: BAR / 2 }, styles.frost]} />;
}

/** The lens in flight, in liquid glass: flat and unseen while the pill rests, bending as it swells. */
function LiquidLens() {
  const { C, dark } = useTheme();
  const page = useBlurTarget((s) => s.name);
  const behind = useMemo(() => (page ? [page, BAR_BACKDROP] : [BAR_BACKDROP]), [page]);
  return (
    <LiquidGlass
      behind={behind}
      swell={SWELL_X}
      radius={PILL_H / 2}
      refractionHeight={10}
      refractionAmount={14}
      dispersion
      innerShadow={8}
      tint={dark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.12)'}
      base={C.background}
      style={StyleSheet.absoluteFill}
    />
  );
}

/** The lens in flight, drawn: white glass with a rim of colour and a shine along its top. */
function Lens({ width }: { width: number }) {
  const { dark } = useTheme();
  const styles = useStyles();
  const r = PILL_H / 2;
  return (
    <>
      <View style={[StyleSheet.absoluteFill, styles.lensGlass, { borderRadius: r }]} />
      <Svg pointerEvents="none" width={width} height={PILL_H} style={StyleSheet.absoluteFill}>
        <Defs>
          {/* The rim: light split at the edge, warm on one side and cool on the other. */}
          <LinearGradient id="rim" x1="0" y1="0" x2="1" y2="0.35">
            <Stop offset="0" stopColor="#FF8FB1" stopOpacity="0.9" />
            <Stop offset="0.22" stopColor="#FFD27A" stopOpacity="0.75" />
            <Stop offset="0.48" stopColor="#FFFFFF" stopOpacity="0.95" />
            <Stop offset="0.74" stopColor="#7FD3FF" stopOpacity="0.8" />
            <Stop offset="1" stopColor="#B69CFF" stopOpacity="0.9" />
          </LinearGradient>
          <LinearGradient id="shine" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={dark ? 0.28 : 0.9} />
            <Stop offset="0.45" stopColor="#FFFFFF" stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect
          x={0.75}
          y={0.75}
          width={width - 1.5}
          height={PILL_H - 1.5}
          rx={r - 0.75}
          fill="url(#shine)"
          stroke="url(#rim)"
          strokeWidth={1.5}
        />
      </Svg>
    </>
  );
}

const useStyles = themed(({ C, dark, shadow }) => ({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: TOP,
  },
  line: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    alignItems: 'center',
  },
  hold: { flex: 1 },
  bar: {
    height: BAR,
    borderRadius: BAR / 2,
    // Android's elevation is a grey slab that shows through glass; a box
    // shadow is drawn outside the bar only, soft and navy, as on iOS.
    ...(Platform.OS === 'android'
      ? ({ boxShadow: dark ? '0 10px 28px rgba(0,0,0,0.5)' : '0 10px 28px rgba(0,0,0,0.12), 0 2px 6px rgba(0,0,0,0.05)' } as object)
      : shadow(8, 24, 0.12)),
  },
  glassClip: { borderRadius: BAR / 2, overflow: 'hidden' },
  // Glass catches light at its rim: a bright hairline all round, brighter
  // along the top, over a whisper of white (of navy, by night) that keeps
  // the labels legible over anything.
  glassEdge: {
    borderRadius: BAR / 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: dark ? C.glassRim : 'rgba(255,255,255,0.85)',
    backgroundColor: dark ? 'rgba(20,20,22,0.42)' : 'rgba(255,255,255,0.18)',
    boxShadow: dark ? `inset 0 1px 0 ${C.glassShine}` : 'inset 0 1px 0 rgba(255,255,255,0.95), inset 0 -1px 0 rgba(0,0,0,0.04)',
  } as object,
  frost: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.glassRim,
    ...(Platform.OS === 'web'
      ? ({
          backgroundColor: C.glass,
          backdropFilter: 'blur(22px) saturate(180%)',
          WebkitBackdropFilter: 'blur(22px) saturate(180%)',
          boxShadow: `0 8px 28px ${dark ? 'rgba(0,0,0,0.5)' : 'rgba(0,0,0,0.1)'}, inset 0 1px 0 ${C.glassShine}`,
        } as object)
      : ({ backgroundColor: C.glassSolid, boxShadow: `inset 0 1px 0 ${C.glassShine}` } as object)),
  },
  lens: { position: 'absolute', top: INSET, left: 0, height: PILL_H },
  pill: { borderRadius: PILL_H / 2, backgroundColor: dark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.07)' },
  lensShadow: { borderRadius: PILL_H / 2, boxShadow: dark ? '0 6px 16px rgba(0,0,0,0.5)' : '0 6px 16px rgba(0,0,0,0.14), 0 1px 3px rgba(0,0,0,0.08)' } as object,
  lensGlass: {
    ...(Platform.OS === 'web'
      ? ({
          backgroundColor: dark ? 'rgba(120,120,128,0.42)' : 'rgba(255,255,255,0.62)',
          backdropFilter: 'blur(3px) saturate(170%) brightness(1.05)',
          WebkitBackdropFilter: 'blur(3px) saturate(170%) brightness(1.05)',
          boxShadow: dark ? '0 6px 18px rgba(0,0,0,0.5)' : '0 6px 18px rgba(0,0,0,0.12), 0 1px 3px rgba(0,0,0,0.08), inset 0 -3px 8px rgba(0,0,0,0.03)',
        } as object)
      : {
          // A box shadow, not elevation: it fades with the lens, and is
          // drawn outside it only.
          backgroundColor: C.raised,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: dark ? C.glassRim : 'rgba(0,0,0,0.1)',
          ...(Platform.OS === 'android'
            ? ({ boxShadow: dark ? '0 6px 16px rgba(0,0,0,0.5)' : '0 6px 16px rgba(0,0,0,0.14), 0 1px 3px rgba(0,0,0,0.08)' } as object)
            : shadow(6, 14, 0.16)),
        }),
  },
  row: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    // A slide along the bar in the web build otherwise selects the labels.
    ...(Platform.OS === 'web' ? ({ userSelect: 'none', touchAction: 'pan-y' } as object) : {}),
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BAR / 2,
  },
  tabInner: { alignItems: 'center', justifyContent: 'center', gap: 2 },
  pressed: { opacity: 0.6 },
  iconBox: {
    width: 28,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: 12, lineHeight: 15, color: C.text },
  badge: {
    position: 'absolute',
    top: -6,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    // The shop's red with white figures, as the iPhone's own bar draws it.
    backgroundColor: Brand.red600,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 11, lineHeight: 14, color: Brand.white },
}));
