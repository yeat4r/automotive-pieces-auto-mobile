import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View, type ColorValue } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Brand } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { Spring, timed } from '@/lib/motion';

/**
 * The tab bar's five glyphs, drawn as one set: a 24-unit box, a 1.8 navy
 * outline with round caps and joins — and, on the open tab, the same drawing
 * filled with the shop's gold under its outline, the way the reference fills
 * its active bag. The outline never changes, so the shape a customer learned
 * is the shape they find; the gold is the "you are here", with the pill
 * behind it and the bolder label (components/tab-bar) saying it twice more.
 *
 * Gold fill under a navy line rather than gold line on white: gold on white
 * measures 1.8:1, under the 3:1 a control's graphic needs, while navy on
 * white or on the pale pill is over 12:1 either way.
 *
 * By night the outline is the light one of the text, and the door and the
 * windscreen — white by day — go dark behind it, or the drawing would be a
 * light line on a light hole.
 *
 * ## Opened, each does what it is
 *
 * The house hops and its door swings, the four tiles fall into place one
 * after the other, the car comes down on its springs and flashes its lights,
 * the basket rolls up, somebody looks up. Once, for the tab that opens, in a
 * third of a second; never by themselves. The basket also gives when its bar
 * goes down into it (`beat`, components/basket-bar).
 */
export type TabIconName = 'home' | 'catalogue' | 'garage' | 'cart' | 'account';

const STROKE = 1.8;
const FILL = Brand.gold500;

type Paint = { line: { stroke: ColorValue; strokeWidth: number; strokeLinecap: 'round'; strokeLinejoin: 'round'; fill: string }; fill: string; pane: string; lamp: ColorValue };
/** One piece of a glyph, and how far from its place it starts when the tab opens. `about`: the point it turns and grows round. */
type Piece = { draw: (p: Paint) => ReactNode; from: { x?: number; y?: number; turn?: number; wide?: number; tall?: number; faint?: number }; about?: [number, number]; after?: number };

const GLYPHS: Record<TabIconName, Piece[]> = {
  home: [
    {
      draw: ({ line, fill }) => (
        <>
          <Path d="M5 10.2 12 4.3l7 5.9V19a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19Z" fill={fill} />
          <Path d="M3.2 11.6 12 4.3l8.8 7.3" {...line} />
          <Path d="M5 10.2V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-8.8" {...line} />
        </>
      ),
      from: { y: 1.6, tall: 0.86 },
      about: [12, 20.5],
    },
    { draw: ({ line, pane }) => <Path d="M9.8 20.5v-4.6a2.2 2.2 0 0 1 4.4 0v4.6" {...line} fill={pane} />, from: { wide: 0.15 }, about: [9.8, 18], after: 70 },
  ],
  catalogue: [
    { draw: ({ line, fill }) => <Rect x={3.5} y={3.5} width={7} height={7} rx={2} {...line} fill={fill} />, from: { wide: 0.5, tall: 0.5 }, about: [7, 7] },
    { draw: ({ line }) => <Rect x={13.5} y={3.5} width={7} height={7} rx={2} {...line} />, from: { wide: 0.5, tall: 0.5 }, about: [17, 7], after: 45 },
    { draw: ({ line }) => <Rect x={3.5} y={13.5} width={7} height={7} rx={2} {...line} />, from: { wide: 0.5, tall: 0.5 }, about: [7, 17], after: 90 },
    { draw: ({ line, fill }) => <Rect x={13.5} y={13.5} width={7} height={7} rx={2} {...line} fill={fill} />, from: { wide: 0.5, tall: 0.5 }, about: [17, 17], after: 135 },
  ],
  garage: [
    {
      draw: ({ line, fill, pane }) => (
        <>
          <Path d="M5 11 6.8 6.3A2 2 0 0 1 8.7 5h6.6a2 2 0 0 1 1.9 1.3L19 11" {...line} fill={pane} />
          <Path d="M4.8 11h14.4a2 2 0 0 1 2 2v3.8a1 1 0 0 1-1 1H3.8a1 1 0 0 1-1-1V13a2 2 0 0 1 2-2Z" {...line} fill={fill} />
          <Path d="M6.2 17.8v2M17.8 17.8v2" {...line} />
        </>
      ),
      from: { y: -2.6, tall: 1.06 },
      about: [12, 19.8],
    },
    { draw: ({ lamp }) => <Circle cx={7.2} cy={14.4} r={1.3} fill={lamp} />, from: { y: -2.6, wide: 2, tall: 2 }, about: [7.2, 14.4], after: 20 },
    { draw: ({ lamp }) => <Circle cx={16.8} cy={14.4} r={1.3} fill={lamp} />, from: { y: -2.6, wide: 2, tall: 2 }, about: [16.8, 14.4], after: 20 },
  ],
  cart: [
    {
      draw: ({ line, fill }) => (
        <>
          <Path d="M5.9 6.1h13.3a.9.9 0 0 1 .87 1.13l-1.9 7.1a1.2 1.2 0 0 1-1.16.9H8.97a1.2 1.2 0 0 1-1.17-.93Z" fill={fill} />
          <Path d="M2.5 3.5h2.1a1 1 0 0 1 1 .78L7.8 14.2a1.2 1.2 0 0 0 1.17.93h8.66a1.2 1.2 0 0 0 1.16-.9l1.9-7.1a.9.9 0 0 0-.87-1.13H5.9" {...line} />
          <Circle cx={9.4} cy={19.4} r={1.6} {...line} />
          <Circle cx={17.2} cy={19.4} r={1.6} {...line} />
        </>
      ),
      from: { x: -3.4, turn: -13 },
      about: [13, 21],
    },
  ],
  account: [
    { draw: ({ line, fill }) => <Path d="M4.6 20.4c.9-3.7 3.9-6.1 7.4-6.1s6.5 2.4 7.4 6.1Z" {...line} fill={fill} />, from: { tall: 0.7 }, about: [12, 20.4] },
    { draw: ({ line, fill }) => <Circle cx={12} cy={8} r={3.8} {...line} fill={fill} />, from: { y: 3 }, after: 45 },
  ],
};

export function TabIcon({ name, active, size = 24, color, beat = 0 }: { name: TabIconName; active: boolean; size?: number; color?: ColorValue; /** Changes when something has come into it. */ beat?: number }) {
  const { C, dark } = useTheme();
  const outline = color ?? C.text;
  const paint: Paint = {
    line: { stroke: outline, strokeWidth: STROKE, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' },
    fill: active ? FILL : 'none',
    pane: active ? (dark ? C.stage : Brand.white) : 'none',
    lamp: active ? Brand.navy900 : outline,
  };
  return (
    <View style={{ width: size, height: size }}>
      {GLYPHS[name].map((piece, i) => (
        <Moving key={i} piece={piece} size={size} active={active} beat={beat}>
          {piece.draw(paint)}
        </Moving>
      ))}
    </View>
  );
}

function Moving({ piece, size, active, beat, children }: { piece: Piece; size: number; active: boolean; beat: number; children: ReactNode }) {
  const { from, after = 0, about = [12, 12] } = piece;
  /** 1 where it starts from, 0 in its place. */
  const off = useSharedValue(0);
  const pressed = useSharedValue(0);
  const was = useRef(active);
  useEffect(() => {
    const opened = active && !was.current;
    was.current = active;
    if (opened) off.set(withDelay(after, withSequence(withTiming(1, timed(70)), withSpring(0, Spring.bouncy))));
  }, [active, after, off]);
  useEffect(() => {
    if (beat) pressed.set(withSequence(withTiming(1, timed(80)), withSpring(0, Spring.bouncy)));
  }, [beat, pressed]);
  const style = useAnimatedStyle(() => {
    const k = (size / 24) * off.get();
    const o = off.get();
    return {
      opacity: 1 - o * (from.faint ?? 0),
      transform: [
        { translateX: (from.x ?? 0) * k },
        { translateY: (from.y ?? 0) * k + pressed.get() * 3 },
        { rotate: `${(from.turn ?? 0) * o}deg` },
        { scaleX: 1 + ((from.wide ?? 1) - 1) * o + pressed.get() * 0.12 },
        { scaleY: 1 + ((from.tall ?? 1) - 1) * o - pressed.get() * 0.12 },
      ],
    };
  });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: [(about[0] / 24) * size, (about[1] / 24) * size, 0] }, style]}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        {children}
      </Svg>
    </Animated.View>
  );
}
