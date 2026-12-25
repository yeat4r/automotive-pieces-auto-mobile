import { SvgXml } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';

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

const made = new Map<string, string>();
const atNight = (xml: string) => {
  const known = made.get(xml);
  if (known) return known;
  const night = xml.replace(/#[0-9a-f]{6}/gi, (colour) => NIGHT[colour.toLowerCase()] ?? colour);
  made.set(xml, night);
  return night;
};

/**
 * One of the shop artist's drawings, at the hour of the page it is on. By
 * night its navy is graphite, like the page's own cards; the gold, the red
 * crosses and the pale metal are left as they were drawn.
 */
export function Drawing({ xml, width, height }: { xml: string; width: number; height: number }) {
  const { dark } = useTheme();
  return <SvgXml xml={dark ? atNight(xml) : xml} width={width} height={height} />;
}
