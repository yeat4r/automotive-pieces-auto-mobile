import type { ReactNode } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Animated, { LayoutAnimationConfig, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { Move, Spring } from '@/lib/motion';

/** Not measured yet: as tall as it is. */
const UNKNOWN = -1;

/**
 * One thing in the place of another: a title that has become something else,
 * a fee that is a word now. The old one goes and the new one comes where it
 * stood. What was there as the page opened is simply there.
 *
 * `of` is what it is showing; it changes when that does, and not each time
 * the page is drawn again. `glides` is for words that may take one line more
 * than those before them, or one less: what is under them moves to its new
 * place, and does not jump there.
 */
export function Swap({ of, glides = false, style, children }: { of: string | number | boolean; glides?: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const tall = useSharedValue(UNKNOWN);
  const room = useAnimatedStyle(() => ({ height: tall.get() === UNKNOWN ? 'auto' : tall.get() }));
  const shown = (
    <LayoutAnimationConfig skipEntering>
      <Animated.View
        key={String(of)}
        entering={Move.follows}
        exiting={Move.goes}
        onLayout={
          glides
            ? (e) => {
                const { height } = e.nativeEvent.layout;
                tall.set(tall.get() === UNKNOWN ? height : withSpring(height, Spring.smooth));
              }
            : undefined
        }
        style={style}
      >
        {children}
      </Animated.View>
    </LayoutAnimationConfig>
  );
  return glides ? <Animated.View style={room}>{shown}</Animated.View> : shown;
}
