import { useIsFocused } from 'expo-router';
import { useEffect, useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';

import { useSvgId } from '@/hooks/use-svg-id';
import { beam, car, clouds, DASH_STEP, dashes, dusk, land, lights, moon, rail, RAIL_STEP, road, SHEET, sky, stars, sun, wheel, type Piece } from '@/lib/road-art';

/** How fast the road goes by, in sheet units a second: a quiet drive. */
const SPEED = 118;

/**
 * A car on a road that turns from day to night: Compte → Apparence, and the
 * welcome screen.
 *
 * `hour` is the time, 0 at noon and 1 at midnight, and everything follows it
 * on the UI thread: the night is laid over the day, piece by piece, the sun
 * goes down in its own colours as the moon comes up on the other side, and
 * the stars come out. `lit` is the switch in the car: the headlights catch, falter once and
 * hold, as a lamp's do. The car drives on meanwhile — rail, road marks and
 * wheels — while the screen is the one being looked at.
 *
 * With reduced motion the scene stands still and changes at once.
 *
 * Decorative: a screen reader passes over it. The drawing is lib/road-art.
 */
export function RoadScene({ width, height, hour, lit, mirrored = false }: { width: number; height: number; hour: SharedValue<number>; lit: boolean; /** The car goes left, in a language read that way. */ mirrored?: boolean }) {
  const id = useSvgId('road');
  const focused = useIsFocused();
  const still = useReducedMotion();
  // As wide as the window, and never less than as tall.
  const k = Math.max(width / SHEET.width, height / SHEET.height);
  // A window wider than the sheet is tall shows less sky: what hangs in it comes down with the edge, most of the way.
  const low = { top: Math.max(0, SHEET.height * k - height) * 0.6 };
  const art = useMemo(
    () => ({
      sky: [sky('day', `${id}sd`), sky('night', `${id}sn`)],
      dusk: dusk(`${id}k`),
      stars: [stars(0), stars(1)],
      sun: sun(`${id}u`),
      moon: moon(`${id}o`),
      clouds: [clouds('day'), clouds('night')],
      land: [land('day', `${id}ld`), land('night', `${id}ln`)],
      rail: [rail('day'), rail('night')],
      road: [road('day', `${id}rd`), road('night', `${id}rn`)],
      dashes: [dashes('day'), dashes('night')],
      car: [car('day', `${id}cd`), car('night', `${id}cn`)],
      rear: [wheel('day', 'rear'), wheel('night', 'rear')],
      front: [wheel('day', 'front'), wheel('night', 'front')],
      beam: beam(`${id}b`),
      lights: lights(`${id}i`),
    }),
    [id],
  );

  // One clock for everything that goes round: it counts sheet units of road.
  const driven = useSharedValue(0);
  const breath = useSharedValue(0);
  useEffect(() => {
    if (still || !focused) return;
    const LAP = RAIL_STEP * DASH_STEP;
    driven.set(0);
    driven.set(withRepeat(withTiming(LAP, { duration: (LAP / SPEED) * 1000, easing: Easing.linear }), -1, false));
    breath.set(withRepeat(withTiming(1, { duration: 3200, easing: Easing.inOut(Easing.quad) }), -1, true));
    return () => {
      cancelAnimation(driven);
      cancelAnimation(breath);
    };
  }, [still, focused, driven, breath]);

  const lamp = useSharedValue(lit ? 1 : 0);
  useEffect(() => {
    const quick = (to: number, duration: number) => withTiming(to, { duration, reduceMotion: ReduceMotion.System });
    lamp.set(lit ? withDelay(420, withSequence(quick(0.9, 70), quick(0.25, 90), quick(1, 160))) : quick(0, 160));
  }, [lit, lamp]);

  const night = useAnimatedStyle(() => ({ opacity: hour.get() }));
  const day = useAnimatedStyle(() => ({ opacity: 1 - hour.get() }));
  const between = useAnimatedStyle(() => ({ opacity: 1 - Math.abs(hour.get() * 2 - 1) }));
  const farRail = useAnimatedStyle(() => ({ transform: [{ translateX: -(driven.get() % RAIL_STEP) * k }] }));
  const nearRoad = useAnimatedStyle(() => ({ transform: [{ translateX: -(driven.get() % DASH_STEP) * k }] }));
  // 14.8 is the tyre's radius on the car's own drawing, 1.14 the car's size on the sheet.
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${driven.get() / (14.8 * 1.14)}rad` }] }));
  const sway = useAnimatedStyle(() => ({ transform: [{ translateY: interpolate(breath.get(), [0, 1], [-0.5, 0.7]) * k }] }));
  const sunset = useAnimatedStyle(() => ({ opacity: interpolate(hour.get(), [0, 0.7], [1, 0], 'clamp'), transform: [{ translateX: hour.get() * 40 * k }, { translateY: hour.get() * 190 * k }] }));
  const moonrise = useAnimatedStyle(() => ({ opacity: interpolate(hour.get(), [0.25, 0.8], [0, 1], 'clamp'), transform: [{ translateX: (hour.get() - 1) * 90 * k }, { translateY: (1 - hour.get()) * 170 * k }] }));
  const starsA = useAnimatedStyle(() => ({ opacity: interpolate(hour.get(), [0.5, 1], [0, 1], 'clamp') * interpolate(breath.get(), [0, 1], [0.55, 1]) }));
  const starsB = useAnimatedStyle(() => ({ opacity: interpolate(hour.get(), [0.5, 1], [0, 1], 'clamp') * interpolate(breath.get(), [0, 1], [1, 0.55]) }));
  const driftA = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(breath.get(), [0, 1], [-4, 6]) * k }] }));
  const driftB = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(breath.get(), [0, 1], [5, -5]) * k }] }));
  const lampOn = useAnimatedStyle(() => ({ opacity: lamp.get() }));

  /** A piece at its place on the sheet; with two, the night's lies over the day's. */
  const both = (day: Piece, dark: Piece) => (
    <>
      <Art piece={day} k={k} />
      <Animated.View style={[StyleSheet.absoluteFill, night]}>
        <Art piece={dark} k={k} />
      </Animated.View>
    </>
  );
  const at = (p: Piece) => ({ position: 'absolute' as const, left: p.x * k, top: p.y * k, width: p.width * k, height: p.height * k });
  /** The same, for a piece that turns about its own middle. */
  const inPlace = (day: Piece, dark: Piece) => (
    <Animated.View style={[at(day), turn]}>
      <SvgXml xml={day.xml} width={day.width * k} height={day.height * k} />
      <Animated.View style={[StyleSheet.absoluteFill, night]}>
        <SvgXml xml={dark.xml} width={dark.width * k} height={dark.height * k} />
      </Animated.View>
    </Animated.View>
  );

  return (
    <View style={[styles.window, { width, height }, mirrored && styles.mirrored]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="road-scene">
      {/* The sheet stands on the window's bottom edge: a short window shows less sky. */}
      <View style={[styles.sheet, { width: SHEET.width * k, height: SHEET.height * k, left: (width - SHEET.width * k) / 2 }]}>
        <Layer>{both(art.sky[0], art.sky[1])}</Layer>
        <Layer style={between}>
          <Art piece={art.dusk} k={k} />
        </Layer>
        <Layer style={starsA}>
          <Art piece={art.stars[0]} k={k} />
        </Layer>
        <Layer style={starsB}>
          <Art piece={art.stars[1]} k={k} />
        </Layer>
        <Layer style={[low, sunset]}>
          <Art piece={art.sun} k={k} />
        </Layer>
        <Layer style={[low, moonrise]}>
          <Art piece={art.moon} k={k} />
        </Layer>
        {/* The clouds are see-through: laid over each other the day's would shine through the night's. */}
        {[driftA, driftB].map((drift, i) => (
          <Layer key={i} style={[low, drift]}>
            <Layer style={day}>
              <Art piece={art.clouds[0][i]} k={k} />
            </Layer>
            <Layer style={night}>
              <Art piece={art.clouds[1][i]} k={k} />
            </Layer>
          </Layer>
        ))}
        <Layer>{both(art.land[0], art.land[1])}</Layer>
        <Layer>{both(art.road[0], art.road[1])}</Layer>
        <Layer style={farRail}>{both(art.rail[0], art.rail[1])}</Layer>
        <Layer style={nearRoad}>{both(art.dashes[0], art.dashes[1])}</Layer>
        <Layer style={lampOn}>
          <Art piece={art.beam} k={k} />
        </Layer>
        <Layer style={sway}>
          {both(art.car[0], art.car[1])}
          <Layer style={lampOn}>
            <Art piece={art.lights} k={k} />
          </Layer>
        </Layer>
        {inPlace(art.rear[0], art.rear[1])}
        {inPlace(art.front[0], art.front[1])}
      </View>
    </View>
  );
}

function Layer({ style, children }: { style?: React.ComponentProps<typeof Animated.View>['style']; children: ReactNode }) {
  return <Animated.View style={[StyleSheet.absoluteFill, style]}>{children}</Animated.View>;
}

function Art({ piece, k }: { piece: Piece; k: number }) {
  return (
    <View style={{ position: 'absolute', left: piece.x * k, top: piece.y * k }}>
      <SvgXml xml={piece.xml} width={piece.width * k} height={piece.height * k} />
    </View>
  );
}

const styles = StyleSheet.create({
  window: { overflow: 'hidden' },
  mirrored: { transform: [{ scaleX: -1 }] },
  sheet: { position: 'absolute', bottom: 0 },
});
