/**
 * The little red crosses the shop's artist puts round every drawing, taken
 * out of it so that they can twinkle on their own (illustrations/drawing).
 * Each is two strokes one over the other, the dark one wider: an upright and
 * a bar through its middle. Found by that shape and that red, so a drawing
 * delivered tomorrow has them too.
 */
export type Cross = { x: number; y: number; arm: number; line: number };

const SHAPE = /<path d="M([\d.]+) ([\d.]+)V([\d.]+)M([\d.]+) ([\d.]+)H([\d.]+)"([^>]*)\/>/g;
const RED = '#eb1d25';

export function apart(xml: string): { still: string; crosses: Cross[]; box: { x: number; y: number; width: number; height: number } } {
  const [x, y, width, height] = (xml.match(/viewBox="([^"]+)"/)?.[1] ?? '0 0 1 1').split(/[\s,]+/).map(Number);
  const crosses: Cross[] = [];
  const red = new Set<string>();
  for (const m of xml.matchAll(SHAPE)) {
    if (!m[7].includes(`stroke="${RED}"`)) continue;
    const [cx, top, foot, left, , right] = m.slice(1, 7).map(Number);
    red.add(`M${m[1]} ${m[2]}V${m[3]}M${m[4]} ${m[5]}H${m[6]}`);
    crosses.push({ x: cx, y: (top + foot) / 2, arm: Math.max(foot - top, right - left) / 2, line: Number(m[7].match(/stroke-width="([\d.]+)"/)?.[1] ?? 3) });
  }
  const still = red.size ? xml.replace(SHAPE, (path) => (red.has(path.match(/d="([^"]+)"/)![1]) ? '' : path)) : xml;
  return { still, crosses, box: { x, y, width, height } };
}
