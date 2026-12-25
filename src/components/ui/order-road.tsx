import { Feather } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';

import { Brand } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { Spring } from '@/lib/motion';
import { roadShare, roadSvg } from '@/lib/dashboard-art';

const PUCK = 30;

/**
 * The road an order travels, from "En attente" to "Livrée" — the same one
 * as on the home-screen widget, with the truck driving up to where the order
 * is when the screen opens. Decorative: the state is said in words beside
 * it, so a screen reader passes over it.
 *
 * The road is there twice, still to do and done, and the truck uncovers the
 * second as it goes: the gold is always exactly as far as it is. The window
 * slides and what is in it slides back, so nothing is laid out on the way.
 */
export function OrderRoad({ step, steps, icon = 'truck' }: { step: number; steps: number; icon?: 'truck' | 'package' | 'check' }) {
  const { dark } = useTheme();
  const { rtl } = useI18n();
  const [width, setWidth] = useState(0);
  const along = useSharedValue(0);
  const share = roadShare(step, steps);
  useEffect(() => {
    along.set(withDelay(160, withSpring(share, Spring.travel)));
  }, [along, share]);
  const travel = Math.max(0, width - PUCK);
  const truck = useAnimatedStyle(() => ({ transform: [{ translateX: (rtl ? 1 - along.get() : along.get()) * travel }] }));
  // How far the window stands from covering the whole road.
  const back = (rtl ? 1 : -1) * (width - PUCK / 2);
  const slide = (rtl ? -1 : 1) * travel;
  const uncovered = useAnimatedStyle(() => ({ transform: [{ translateX: back + slide * along.get() }] }));
  const held = useAnimatedStyle(() => ({ transform: [{ translateX: -(back + slide * along.get()) }] }));
  const road = (upTo: number) => <SvgXml xml={roadSvg({ width, step: upTo, steps, ground: dark ? 'dark' : 'light', rtl, truck: false })} width={width} height={32} />;
  return (
    <View style={styles.road} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {width ? (
        <>
          {road(-1)}
          <View style={[StyleSheet.absoluteFill, styles.lane]}>
            <Animated.View style={[styles.window, { width }, uncovered]}>
              <Animated.View style={held}>{road(steps - 1)}</Animated.View>
            </Animated.View>
          </View>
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
  lane: { overflow: 'hidden' },
  window: { position: 'absolute', top: 0, left: 0, height: 32, overflow: 'hidden' },
  puck: { position: 'absolute', top: 1, left: 0, width: PUCK, height: PUCK, borderRadius: PUCK / 2, backgroundColor: Brand.gold500, alignItems: 'center', justifyContent: 'center' },
});
