import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Line, Path } from 'react-native-svg';

import { Spacing } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { barcodePath } from '@/lib/barcode';
import { Ease, timed } from '@/lib/motion';
import { BITE, ticketPath } from '@/lib/ticket-shape';
import { Text } from './text';

/** How long the paper takes to come out. */
const FEED = 1250;

/**
 * A ticket, as the till prints one: what happened on the stub, what it says
 * under the line it tears along, and at its foot a barcode a scanner can read
 * (lib/barcode). After the picture the owner sent, December 25, 2026.
 *
 * It comes out of a slot, once, as paper does — steadily, and slowing down —
 * and the slot goes when it is out. Its room is there from the first frame,
 * so nothing under it moves. `onOut` is for what follows: the paper bits, a
 * tap in the hand. With reduced motion it is simply there.
 */
export function Ticket({ stub, children, code, after = 0, onOut }: { stub: ReactNode; children: ReactNode; /** What the barcode says, and is written under it. */ code: string; /** Something is still over the page: the paper waits this long. */ after?: number; onOut?: () => void }) {
  const { C, dark } = useTheme();
  const styles = useStyles();
  const still = useReducedMotion();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [tear, setTear] = useState(0);
  const { width, height } = size;
  const measured = width > 0 && tear > 0;
  const [printed, setPrinted] = useState(still);
  const done = () => {
    setPrinted(true);
    onOut?.();
  };
  const out = useSharedValue(still ? 1 : 0);
  const slot = useSharedValue(still ? 0 : 1);

  useEffect(() => {
    if (!measured || still) return;
    out.set(
      withDelay(
        160 + after,
        withTiming(1, timed(FEED, Ease.inOut), (finished) => {
          if (finished) runOnJS(done)();
        }),
      ),
    );
    slot.set(withDelay(FEED + 120 + after, withTiming(0, timed(360))));
    // Once, when the paper is measured: a ticket is printed one time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measured, still]);

  const feed = useAnimatedStyle(() => ({ transform: [{ translateY: (out.get() - 1) * (height + 24) }] }));
  const mouth = useAnimatedStyle(() => ({ opacity: slot.get(), transform: [{ scaleX: 0.9 + slot.get() * 0.1 }] }));
  const bars = Math.min(232, width - 96);
  const barcode = measured ? barcodePath(code, bars, 58) : null;

  return (
    // Closed at the top while the paper comes out; open after, for the paper bits to fly over it.
    <View style={[styles.window, !printed && styles.printing]} testID="ticket">
      <Animated.View style={[styles.sheet, !measured && styles.unseen, feed]} onLayout={(e) => setSize({ width: Math.round(e.nativeEvent.layout.width), height: Math.round(e.nativeEvent.layout.height) })}>
        {measured ? (
          <>
            {/* The shadow is a rounded card's, a little inside the paper: a shadow of the teeth would be noise. */}
            {dark ? null : <View style={styles.lift} />}
            <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
              <Path d={ticketPath(width, height, tear)} fill={C.card} />
              <Line x1={BITE + 14} x2={width - BITE - 14} y1={tear} y2={tear} stroke={C.textFaint} strokeOpacity={0.7} strokeWidth={1} strokeDasharray="6 5" />
            </Svg>
          </>
        ) : null}
        <View style={styles.stub} onLayout={(e) => setTear(Math.round(e.nativeEvent.layout.height))}>
          {stub}
        </View>
        <View style={styles.body}>{children}</View>
        {barcode ? (
          <View style={styles.foot}>
            <View style={styles.perforation} />
            {/* Black on white at any hour: a scanner does not read it the other way round. */}
            <View style={dark ? styles.plate : null} accessible accessibilityRole="image" accessibilityLabel={code}>
              <Svg width={bars} height={58}>
                <Path d={barcode} fill="#000000" />
              </Svg>
            </View>
            <Text style={styles.code} selectable>
              {code}
            </Text>
          </View>
        ) : (
          <View style={styles.foot} />
        )}
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.slot, mouth]} />
    </View>
  );
}

/** One thing the ticket says: what it is, small, and what it says, dark. */
export function TicketField({ label, value, wide = false, align = 'left', testID }: { label: string; value: string; wide?: boolean; align?: 'left' | 'right'; testID?: string }) {
  const styles = useStyles();
  return (
    <View style={[styles.field, wide && styles.wide]} testID={testID}>
      <Text variant="hint" style={[styles.fieldLabel, { textAlign: align }]} numberOfLines={1}>
        {label}
      </Text>
      <Text variant="rowTitle" style={[styles.fieldValue, { textAlign: align }]} selectable>
        {value}
      </Text>
    </View>
  );
}

/** Room round the ticket inside its window, for its shadow. */
const ROUND = 24;

const useStyles = themed(({ C, dark }) => ({
  printing: { overflow: 'hidden' },
  window: { marginHorizontal: -ROUND, paddingHorizontal: ROUND, paddingTop: 4, paddingBottom: 36, marginBottom: -20 },
  sheet: { width: '100%' },
  unseen: { opacity: 0 },
  lift: { position: 'absolute', left: 14, right: 14, top: 30, bottom: 22, borderRadius: 28, boxShadow: '0px 14px 44px rgba(28,48,92,0.12)' },
  slot: { position: 'absolute', top: 0, left: ROUND - 8, right: ROUND - 8, height: 7, borderRadius: 4, backgroundColor: dark ? '#3a3a3c' : '#1c1c1e' },
  stub: { alignItems: 'center', gap: 6, paddingTop: 30, paddingBottom: 30, paddingHorizontal: Spacing.four },
  body: { gap: 20, paddingTop: 28, paddingBottom: 26, paddingHorizontal: Spacing.four },
  foot: { alignItems: 'center', gap: Spacing.two, paddingBottom: 38, minHeight: 150 },
  perforation: { alignSelf: 'stretch', height: 0, marginBottom: 26, borderTopWidth: 2, borderStyle: 'dashed', borderColor: dark ? '#3a3a3c' : '#ececf0' },
  plate: { padding: 12, borderRadius: 12, backgroundColor: C.plate },
  code: { fontSize: 13, lineHeight: 18, letterSpacing: 3, color: C.text, textAlign: 'center', writingDirection: 'ltr' },
  field: { flex: 1, minWidth: 0, gap: 3 },
  // The first of a pair holds a number or a date, which are longer than what stands beside them.
  wide: { flex: 1.35 },
  fieldLabel: { fontSize: 12, lineHeight: 16 },
  fieldValue: { fontSize: 15, lineHeight: 20 },
}));
