import { Feather } from '@expo/vector-icons';
import { useEffect } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import { Brand } from '@/constants/theme';
import { themed } from '@/hooks/use-theme';
import { Spring } from '@/lib/motion';

/** Done, in green, landing on the corner of what it is about. */
export function Tick({ show = true, size = 34, after = 180, style }: { show?: boolean; size?: number; after?: number; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  const come = useSharedValue(0);
  useEffect(() => {
    come.set(show ? withDelay(after, withSpring(1, Spring.bouncy)) : 0);
  }, [show, after, come]);
  const pop = useAnimatedStyle(() => ({ opacity: Math.min(1, come.get() * 2), transform: [{ scale: come.get() }] }));
  if (!show) return null;
  return (
    <Animated.View style={[styles.tick, { width: size, height: size, borderRadius: size / 2 }, style, pop]}>
      <Feather name="check" size={Math.round(size * 0.54)} color={Brand.white} />
    </Animated.View>
  );
}

const useStyles = themed(({ C }) => ({
  tick: { position: 'absolute', borderWidth: 3, borderColor: C.card, backgroundColor: C.successFill, alignItems: 'center', justifyContent: 'center' },
}));
