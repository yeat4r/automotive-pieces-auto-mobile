import { useEffect, useRef } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';

import { Brand } from '@/constants/theme';
import { themed } from '@/hooks/use-theme';
import { Ease, Spring, timed } from '@/lib/motion';
import { DrawnTick } from './drawn-tick';

/** The disc has nearly landed when the pen touches it. */
const WRITES_AFTER = 150;
const WRITES = 260;

/**
 * Done, in green, landing on the corner of what it is about; the tick is
 * written once it is there.
 *
 * `there`: it was done before the page opened, and makes no entrance.
 */
export function Tick({ show = true, size = 34, after = 180, there = false, style }: { show?: boolean; size?: number; after?: number; there?: boolean; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  const come = useSharedValue(there ? 1 : 0);
  const written = useSharedValue(there ? 1 : 0);
  const standing = useRef(there);
  useEffect(() => {
    if (standing.current && show) return;
    standing.current = false;
    come.set(show ? withDelay(after, withSpring(1, Spring.bouncy)) : 0);
    written.set(show ? withDelay(after + WRITES_AFTER, withTiming(1, timed(WRITES, Ease.inOut))) : 0);
  }, [show, after, come, written]);
  const pop = useAnimatedStyle(() => ({ opacity: Math.min(1, come.get() * 2), transform: [{ scale: come.get() }] }));
  if (!show) return null;
  return (
    <Animated.View pointerEvents="none" style={[styles.tick, { width: size, height: size, borderRadius: size / 2 }, style, pop]}>
      <DrawnTick size={Math.round(size * 0.7)} color={Brand.white} weight={3} done={written} />
    </Animated.View>
  );
}

const useStyles = themed(({ C }) => ({
  tick: { position: 'absolute', borderWidth: 3, borderColor: C.card, backgroundColor: C.successFill, alignItems: 'center', justifyContent: 'center' },
}));
