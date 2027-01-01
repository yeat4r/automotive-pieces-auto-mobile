import type { ReactNode } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';

import { Move } from '@/lib/motion';

/**
 * One thing in the place of another: a title that has become something else,
 * a fee that is a word now. The old one goes as the new one comes, where it
 * stood. What was there as the page opened is simply there.
 *
 * `of` is what it is showing; it changes when that does, and not each time
 * the page is drawn again.
 */
export function Swap({ of, style, children }: { of: string | number | boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return (
    <LayoutAnimationConfig skipEntering>
      <Animated.View key={String(of)} entering={Move.comes} exiting={Move.goes} style={style}>
        {children}
      </Animated.View>
    </LayoutAnimationConfig>
  );
}
