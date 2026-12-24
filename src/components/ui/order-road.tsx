import { Feather } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';

import { Brand } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { roadShare, roadSvg, type Ground } from '@/lib/dashboard-art';

const PUCK = 30;

/**
 * The road an order travels, from "En attente" to "Livrée" — the same one
 * as on the home-screen widget, with the truck driving up to where the order
 * is when the screen opens. Decorative: the state is said in words beside
 * it, so a screen reader passes over it.
 */
export function OrderRoad({ step, steps, ground, icon = 'truck' }: { step: number; steps: number; /** What it lies on; the page's own light unless said otherwise. */ ground?: Ground; icon?: 'truck' | 'package' | 'check' }) {
  const { scheme } = useTheme();
  const { rtl } = useI18n();
  const [width, setWidth] = useState(0);
  const along = useSharedValue(0);
  const share = roadShare(step, steps);
  useEffect(() => {
    along.set(withDelay(120, withTiming(share, { duration: 900, easing: Easing.inOut(Easing.cubic), reduceMotion: ReduceMotion.System })));
  }, [along, share]);
  const travel = Math.max(0, width - PUCK);
  const truck = useAnimatedStyle(() => ({ transform: [{ translateX: (rtl ? 1 - along.get() : along.get()) * travel }] }));
  return (
    <View style={styles.road} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {width ? (
        <>
          <SvgXml xml={roadSvg({ width, step, steps, ground: ground ?? scheme, rtl, truck: false })} width={width} height={32} />
          <Animated.View style={[styles.puck, truck]}>
            <Feather name={icon} size={15} color={Brand.navy950} style={rtl && icon === 'truck' ? { transform: [{ scaleX: -1 }] } : undefined} />
          </Animated.View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  road: { height: 32, width: '100%' },
  puck: { position: 'absolute', top: 1, left: 0, width: PUCK, height: PUCK, borderRadius: PUCK / 2, backgroundColor: Brand.gold500, alignItems: 'center', justifyContent: 'center' },
});
