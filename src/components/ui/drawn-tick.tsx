import Animated, { useAnimatedProps, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

const Line = Animated.createAnimatedComponent(Path);
const TICK = 'M6.6 12.7L10.3 16.3L17.5 8.5';
/** A hair more than the line is long, so that nothing of it is there before it starts. */
const LENGTH = 17;

/**
 * A tick, written the way a pen writes one: the short stroke, then the long
 * one. `done` takes it from nothing to whole, and back. The colour is the
 * caller's, and so is what it is written on.
 */
export function DrawnTick({ size, color, weight = 2.7, done }: { size: number; color: string; weight?: number; done: SharedValue<number> }) {
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: LENGTH * (1 - Math.min(1, Math.max(0, done.get()))), strokeOpacity: Math.min(1, done.get() * 8) }));
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Line d={TICK} fill="none" stroke={color} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[LENGTH, LENGTH]} animatedProps={drawn} />
    </Svg>
  );
}
