import { Feather } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedReaction, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Border, IconSize, MaxContentWidth, Radius, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useI18n } from '@/i18n/provider';
import { landing, rubber, Spring, timed } from '@/lib/motion';
import { Text } from './text';

/** It goes if what is left of the throw would take it past this much of itself. */
const LOW = 0.45;
/** Before it has been measured it waits out of sight. */
const FAR = 4000;

/**
 * A sheet from the bottom of the screen, for a short list of choices.
 *
 * It exists because of one rule: a destructive action never sits beside the
 * action it could be mistaken for. "Retirer ce véhicule" next to "Voir les
 * pièces compatibles" is two taps apart on a phone held one-handed on a bus,
 * and the cost of the wrong one is a customer's saved car. So the garage's
 * per-vehicle actions live behind a single "…" and open here, at the bottom
 * of the screen where the thumb already is.
 *
 * ## It is held, not played
 *
 * The sheet is wherever the finger has it. It is taken by its head — or
 * anywhere, when nothing in it scrolls — follows exactly, resists being
 * pulled up past its place, and when let go goes on at the speed it was
 * thrown: down and away, or back up. Caught half way through either, it stops
 * under the finger. The page behind lightens as it goes, by the same measure.
 * All of it on the UI thread.
 *
 * A sheet whose content changes size (the address, one question after
 * another) slides to its new height instead of jumping to it. What it showed
 * stays on it as it goes down: by then the page has moved on, and has nothing
 * left to ask.
 *
 * Built on React Native's own `Modal`: the platform's modal traps focus,
 * closes on the Android back button and announces itself to VoiceOver and
 * TalkBack. A drag is never the only way out — the close button, the page
 * behind and the back button all do it — and with Reduce Motion the sheet
 * does not travel; it fades.
 */
export function BottomSheet({
  visible,
  onClose,
  title,
  scrolls = false,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  /** Something in it scrolls or is typed into: only the head is a handle. */
  scrolls?: boolean;
  children: React.ReactNode;
}) {
  const { C } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { t, rtl } = useI18n();
  const flat = useReduceMotion();
  // Mounted through the closing animation, then gone.
  const [shown, setShown] = useState(visible);
  // How far below its place it is, and how tall it is.
  const y = useSharedValue(FAR);
  const tall = useSharedValue(0);
  const fade = useSharedValue(0);
  const leaving = useSharedValue(false);
  const from = useSharedValue(0);
  const height = useRef(0);
  const latest = useRef(visible);

  // Opening mounts it at once (adjusted during render, not in an effect).
  if (visible && !shown) setShown(true);
  const [held, setHeld] = useState({ title, children });
  if (visible && (children !== held.children || title !== held.title)) setHeld({ title, children });

  const rise = useCallback(() => {
    leaving.set(false);
    if (flat) {
      y.set(0);
      fade.set(withTiming(1, timed(180)));
    } else y.set(withSpring(0, Spring.smooth));
  }, [flat, fade, leaving, y]);

  const gone = useCallback(() => {
    const unmount = () => {
      height.current = 0;
      tall.set(0);
      y.set(FAR);
      setShown(false);
    };
    if (!latest.current) return unmount();
    // Thrown away, and still asked for: it has gone back a page rather than
    // closed (the address, from a list to its form), and comes up again with
    // it. A slow phone may only be late in saying so.
    setTimeout(() => (latest.current ? rise() : unmount()), 120);
  }, [rise, tall, y]);

  useEffect(() => {
    latest.current = visible;
    if (!height.current) return;
    if (visible) return rise();
    if (leaving.get()) return;
    leaving.set(true);
    if (flat)
      fade.set(
        withTiming(0, timed(160), (done) => {
          if (done) runOnJS(gone)();
        }),
      );
    else y.set(withSpring(tall.get() + 40, Spring.leave));
  }, [visible, flat, rise, gone, fade, leaving, tall, y]);

  // Out of sight is gone: the spring's last hundredths are nobody's to wait for.
  useAnimatedReaction(
    () => leaving.get() && tall.get() > 0 && y.get() >= tall.get(),
    (out, before) => {
      if (out && !before && !flat) runOnJS(gone)();
    },
  );

  const measured = (h: number) => {
    const before = height.current;
    if (h === before) return;
    height.current = h;
    tall.set(h);
    if (!before) {
      if (!flat) y.set(h + 40);
      rise();
    } else if (!flat && leaving.get()) {
      // Taller as it goes: it has further to go, or it would stop short of
      // being gone and lie there unseen, over a page nobody could touch.
      y.set(withSpring(h + 40, Spring.leave));
    } else if (!flat) {
      // Its top stays where it was, and slides to where it goes.
      y.set(y.get() + h - before);
      y.set(withSpring(0, Spring.smooth));
    }
  };

  const pan = usePanGesture({
    enabled: !flat,
    activeOffsetY: [-8, 8],
    failOffsetX: [-24, 24],
    onActivate: () => {
      from.set(y.get());
    },
    onUpdate: (e) => {
      const at = from.get() + e.translationY;
      y.set(at >= 0 ? at : -rubber(-at, 90));
    },
    onDeactivate: (e) => {
      if (landing(y.get(), e.velocityY) < tall.get() * LOW) return y.set(withSpring(0, { ...Spring.smooth, velocity: e.velocityY }));
      leaving.set(true);
      y.set(withSpring(tall.get() + 40, { ...Spring.leave, velocity: Math.max(e.velocityY, 400) }));
      runOnJS(onClose)();
    },
  });

  const backdrop = useAnimatedStyle(() => ({ opacity: flat ? fade.get() : tall.get() ? Math.min(1, Math.max(0, 1 - y.get() / tall.get())) : 0 }));
  // Both, always: the phone's wish about motion is known a moment after the
  // page, and a style that loses its transform keeps the last one it had —
  // four thousand points down, for a sheet that should only have faded in.
  const place = useAnimatedStyle(() => ({ opacity: flat ? fade.get() : 1, transform: [{ translateY: flat ? 0 : y.get() }] }));

  const head = (
    <View>
      <View style={styles.grabber} />
      <View style={[styles.head, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        <Text variant="rowTitle" style={styles.title} numberOfLines={2}>
          {visible ? title : held.title}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t('garage.cancel')} onPress={onClose} style={({ pressed }) => [styles.close, pressed && styles.closePressed]}>
          <View style={styles.closeDisc}>
            <Feather name="x" size={IconSize.medium} color={C.textMuted} />
          </View>
        </Pressable>
      </View>
    </View>
  );
  // With a mouse a row dragged and let go is also a row clicked: there, the head is the handle.
  const byHead = scrolls || Platform.OS === 'web';
  const sheet = (
    <Animated.View accessibilityViewIsModal onLayout={(e) => measured(Math.round(e.nativeEvent.layout.height))} style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.three }, place]} testID="sheet">
      {/* What is under its foot when it is pulled up, or grows. */}
      <View style={styles.tail} />
      {byHead ? <GestureDetector gesture={pan}>{head}</GestureDetector> : head}
      {visible ? children : held.children}
    </Animated.View>
  );

  return (
    <Modal visible={shown} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <GestureHandlerRootView style={styles.root}>
        {/* The backdrop is a button, not decoration: tapping outside is how
            most people close a sheet, and a screen reader needs to be told
            that is available. */}
        <Animated.View style={[styles.backdrop, backdrop]}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('garage.cancel')} onPress={onClose} style={StyleSheet.absoluteFill} />
        </Animated.View>

        {/* A sheet with fields (checkout's address, the SMS code) rides up
            with the keyboard rather than under it. */}
        <KeyboardAvoidingView style={styles.dock} behavior={Platform.OS === 'ios' ? 'padding' : undefined} pointerEvents="box-none">
          {byHead ? sheet : <GestureDetector gesture={pan}>{sheet}</GestureDetector>}
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

/**
 * One choice in a sheet.
 *
 * `tone="danger"` is red text and a red icon, and it is always the last row
 * with a rule above it — separated rather than merely coloured, because
 * colour alone is not a signal a red-green colourblind customer receives.
 */
export function SheetAction({
  icon,
  label,
  onPress,
  tone = 'default',
  separated = false,
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  label: string;
  onPress: () => void;
  tone?: 'default' | 'danger';
  separated?: boolean;
}) {
  const { C } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  const colour = tone === 'danger' ? C.danger : C.text;

  return (
    <View>
      {/* The rule is its own element rather than a border on the row. The row
          is rounded so that its pressed state is a pill, and a 1px top border
          on a rounded box follows the corners round — which looked like the
          top of a card had been drawn above the delete action rather than a
          separator between two choices. */}
      {separated ? <View style={styles.rule} /> : null}
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [
          styles.action,
          { flexDirection: rtl ? 'row-reverse' : 'row' },
          pressed && styles.actionPressed,
        ]}
      >
        <Feather name={icon} size={IconSize.large} color={colour} />
        <Text variant="body" tone={colour} style={styles.actionLabel} numberOfLines={2}>
          {label}
        </Text>
      </Pressable>
    </View>
  );
}

const useStyles = themed(({ C, dark }) => ({
  root: { flex: 1 },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.scrim },
  dock: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    backgroundColor: C.card,
    borderTopLeftRadius: Radius.hero,
    borderTopRightRadius: Radius.hero,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
  tail: { position: 'absolute', left: 0, right: 0, top: '100%', height: 700, backgroundColor: C.card },
  grabber: { width: 36, height: 5, borderRadius: 3, backgroundColor: dark ? '#5a5a5e' : '#c7c7cc', alignSelf: 'center', marginBottom: Spacing.one },
  head: { alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two, paddingBottom: Spacing.two },
  title: { flex: 1, fontSize: 18, lineHeight: 24 },
  // A full tap target round a disc the size the system draws it.
  close: { width: Tap.min, height: Tap.min, borderRadius: Radius.chip, alignItems: 'center', justifyContent: 'center' },
  closeDisc: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface },
  closePressed: { opacity: 0.6 },
  action: {
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: Tap.primary,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.tile,
  },
  rule: {
    height: Border.thin,
    backgroundColor: C.border,
    marginVertical: Spacing.two,
    marginHorizontal: Spacing.two,
  },
  actionPressed: { backgroundColor: C.surface },
  actionLabel: { flex: 1 },
}));
