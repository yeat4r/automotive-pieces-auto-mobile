import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';
import { apart, type Cross } from '@/lib/crosses';
import { Crosses } from './crosses';

/** The artist's navies, and the grey each of them is on a black page. */
const NIGHT: Record<string, string> = {
  '#02060f': '#111113',
  '#050d22': '#1c1c1e',
  '#081633': '#2c2c2e',
  '#13244d': '#3f3f42',
  '#2a3343': '#3a3a3c',
  '#1f2633': '#2c2c2e',
  '#2b3990': '#636366',
  '#2c3f75': '#76767b',
  '#3b4658': '#48484a',
  '#4a5f94': '#98989d',
  '#4b5a6f': '#636366',
  '#4f66a0': '#98989d',
  '#6b7a8f': '#7c7c80',
};

const made = new Map<string, { day: string; night: string; crosses: Cross[]; wide: number }>();
/** Taken apart once: what stands still, by day and by night, and the crosses round it. */
const madeOf = (xml: string) => {
  const known = made.get(xml);
  if (known) return known;
  const { still, crosses, box } = apart(xml);
  const all = { day: still, night: still.replace(/#[0-9a-f]{6}/gi, (colour) => NIGHT[colour.toLowerCase()] ?? colour), crosses: crosses.map((c) => ({ ...c, x: c.x - box.x, y: c.y - box.y })), wide: box.width };
  made.set(xml, all);
  return all;
};

/**
 * One of the shop artist's drawings, at the hour of the page it is on. By
 * night its navy is graphite, like the page's own cards; the gold, the red
 * crosses and the pale metal are left as they were drawn. The crosses twinkle
 * as it is met (illustrations/crosses).
 */
export function Drawing({ xml, width, height }: { xml: string; width: number; height: number }) {
  const { dark } = useTheme();
  const { day, night, crosses, wide } = madeOf(xml);
  const still = <SvgXml xml={dark ? night : day} width={width} height={height} />;
  if (!crosses.length) return still;
  return (
    <View style={{ width, height }}>
      {still}
      <Crosses at={crosses} k={width / wide} />
    </View>
  );
}
