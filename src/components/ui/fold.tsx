import { Feather } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { IconSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { AT_ONCE, Spring } from '@/lib/motion';

/** Not measured yet: as tall as it is. */
const UNKNOWN = -1;

/**
 * What is there when it is asked for, and makes room for itself as it comes.
 *
 * It opens on a spring, and what is under it gives way as it does. The
 * content is laid out at its full height from the first frame inside a window
 * that grows over it, so nothing reflows on the way and the last line is
 * never cut: if the content grows once open, so does the window. Asked back
 * half way, it turns round from where it is. Open and at rest it cuts nothing
 * off, so a card in it keeps its shadow.
 *
 * It serves as well for a part of a page that comes when the shop answers:
 * give it nothing to show and it closes over what it had. `gap` is the room
 * the page leaves between its parts, which is not there either while this one
 * is closed. What is asked for as the page itself appears was there already.
 */
export function Fold({ open, gap = 0, children }: { open: boolean; gap?: number; children: ReactNode }) {
  // There while it is open and until it has finished closing.
  const [there, setThere] = useState(open);
  if (open && !there) setThere(true);
  const [still, setStill] = useState(open);
  if (!open && still) setStill(false);
  const [held, setHeld] = useState(children);
  if (open && children && children !== held) setHeld(children);

  const share = useSharedValue(open ? 1 : 0);
  const tall = useSharedValue(open ? UNKNOWN : 0);
  const gone = useCallback(() => {
    setThere(false);
    tall.set(0);
  }, [tall]);
  const since = useRef(0);
  useEffect(() => {
    if (!since.current) {
      since.current = performance.now();
      return;
    }
    if (open && performance.now() - since.current < AT_ONCE) {
      share.set(1);
      setStill(true);
      return;
    }
    share.set(
      withSpring(open ? 1 : 0, open ? Spring.smooth : Spring.leave, (done) => {
        if (!done) return;
        if (open) runOnJS(setStill)(true);
        else runOnJS(gone)();
      }),
    );
  }, [open, share, gone]);
  const window = useAnimatedStyle(() => ({
    height: tall.get() === UNKNOWN ? 'auto' : tall.get() * share.get(),
    marginTop: gap * (share.get() - 1),
    opacity: Math.min(1, share.get() * 1.4),
  }));
  if (!there) return null;
  return (
    <Animated.View style={[!still && styles.window, window]}>
      <View onLayout={(e) => tall.set(e.nativeEvent.layout.height)}>{open && children ? children : held}</View>
    </Animated.View>
  );
}

/** The sign that a row opens, turning down as it does. */
export function Chevron({ open }: { open: boolean }) {
  const { C } = useTheme();
  const { rtl } = useI18n();
  const turn = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    turn.set(withSpring(open ? 1 : 0, Spring.smooth));
  }, [open, turn]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get() * (rtl ? -90 : 90)}deg` }] }));
  return (
    <Animated.View style={style}>
      <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={IconSize.large} color={C.textMuted} />
    </Animated.View>
  );
}

/** The sign that something can be given here. Open, it is the cross that takes it back: the same two strokes, turned. */
export function Plus({ open }: { open: boolean }) {
  const { C } = useTheme();
  const turn = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    turn.set(withSpring(open ? 1 : 0, Spring.smooth));
  }, [open, turn]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get() * 135}deg` }] }));
  return (
    <Animated.View style={style}>
      <Feather name="plus" size={IconSize.large} color={C.textMuted} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({ window: { overflow: 'hidden' } });
