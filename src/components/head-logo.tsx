import { Image } from 'expo-image';
import { useNavigation } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type HostInstance } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { useI18n } from '@/i18n/provider';
import { LOCKUP, lockupIn } from '@/lib/logo';
import { sprung } from '@/lib/motion';
import { whereIs } from '@/lib/where';
import { COMING, LANDED, launchClock, useLaunch } from '@/store/launch';

const LOGO = require('@/assets/images/logo-lockup.png');

/** When the hexagon comes, by the launch's clock, and how far round it is when it does. */
const TURN_AT = 330;
const TURN = { duration: 560, dampingRatio: 0.66 };
const ROUND = -150;

/**
 * The shop's logo at the top of a page: the home's, and the welcome's.
 *
 * On the page the app opens on it is where the launch screen ends. The name
 * that was alone in the middle of the screen comes up and lies exactly here
 * (components/preloader), and the gold hexagon turns into its place beside
 * it, as a nut is tightened. Until then there is nothing here, or the name
 * would be on the screen twice.
 *
 * Two windows onto one picture, cut in the empty space between the hexagon
 * and the name, so at rest it is the picture.
 */
export function HeadLogo({ width, height }: { width: number; height: number }) {
  const { t } = useI18n();
  const [landing] = useState(() => !useLaunch.getState().over);
  if (!landing) return <Image source={LOGO} style={{ width, height }} contentFit="contain" accessibilityLabel={t('app.name')} />;
  return <Landing width={width} height={height} label={t('app.name')} />;
}

function Landing({ width, height, label }: { width: number; height: number; label: string }) {
  const navigation = useNavigation();
  const box = useRef<HostInstance>(null);
  useEffect(() => {
    // Only the page in front: under a page opened from a notification, the home has its logo too.
    const logo = async () => (navigation.isFocused() ? whereIs(box.current) : null);
    useLaunch.setState({ logo });
    return () => {
      if (useLaunch.getState().logo === logo) useLaunch.setState({ logo: null });
    };
  }, [navigation]);

  const { pixel, left, top } = lockupIn({ width, height });
  const cut = Math.round(left + LOCKUP.between * pixel);
  const turn = useAnimatedStyle(() => {
    const p = sprung(launchClock.get() * COMING - TURN_AT, TURN);
    return { opacity: Math.min(1, p * 3), transform: [{ rotate: `${(1 - p) * ROUND}deg` }, { scale: Math.max(0.01, p) }] };
  });
  const words = useAnimatedStyle(() => ({ opacity: launchClock.get() * COMING >= LANDED ? 1 : 0 }));
  return (
    <View ref={box} collapsable={false} accessible accessibilityRole="image" accessibilityLabel={label} style={{ width, height }}>
      <Animated.View style={[styles.window, { left: 0, width: cut, height, transformOrigin: [left + LOCKUP.hexagon.x * pixel, top + LOCKUP.hexagon.y * pixel, 0] }, turn]}>
        <Image source={LOGO} style={{ width, height }} contentFit="contain" />
      </Animated.View>
      <Animated.View style={[styles.window, { left: cut, width: width - cut, height }, words]}>
        <Image source={LOGO} style={{ width, height, marginLeft: -cut }} contentFit="contain" />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  window: { position: 'absolute', top: 0, overflow: 'hidden' },
});
