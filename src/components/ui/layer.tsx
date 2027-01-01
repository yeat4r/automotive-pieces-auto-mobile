import { useEffect } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Ease, timed } from '@/lib/motion';

/** As long to come up as to go: the card it is on is opening or closing meanwhile. */
const LIGHTS = 240;

/**
 * A colour over the whole of a card, or a line round it, that comes up and
 * goes: it has been accepted, it is the one that was chosen.
 *
 * It is there all along, seen or not. One that was put in and taken out would
 * leave in the shape the card had at that moment, and stick out of a card
 * that is already closing.
 */
export function Layer({ on, style }: { on: boolean; style: StyleProp<ViewStyle> }) {
  const lit = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    lit.set(withTiming(on ? 1 : 0, timed(LIGHTS, Ease.inOut)));
  }, [on, lit]);
  const seen = useAnimatedStyle(() => ({ opacity: lit.get() }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style, seen]} />;
}
