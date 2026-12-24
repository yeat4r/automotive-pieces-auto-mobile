import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Palettes, type Scheme, type ThemeColor } from '../../constants/palette';

type RGB = [number, number, number];

/** A colour as it is seen: a translucent one laid over what is behind it. */
function seen(colour: string, behind: RGB = [255, 255, 255]): RGB {
  if (colour.startsWith('#')) return [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16)) as RGB;
  const [r, g, b, a = 1] = colour.match(/[\d.]+/g)!.map(Number);
  return [r, g, b].map((v, i) => v * a + behind[i] * (1 - a)) as RGB;
}
const luminance = (c: RGB) => {
  const [r, g, b] = c.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: RGB, b: RGB) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** What is written on what, somewhere in the app: words need 4.5:1. */
const WORDS: [ThemeColor[], ThemeColor[]][] = [
  [['text', 'textMuted', 'textFaint'], ['background', 'ground', 'card']],
  [['text', 'textMuted'], ['surface', 'surfacePressed', 'raised']],
  [['textInverse', 'textOnNavy'], ['surfaceBrand', 'surfaceBrandPressed']],
  [['textInverse'], ['dangerFill', 'successFill']],
  [['onInk'], ['ink']],
  [['onAccent'], ['accent', 'accentPressed']],
  [['maker', 'danger', 'success', 'cautionText', 'info'], ['background', 'card', 'surface']],
  [['success', 'text'], ['successSurface']],
  [['danger', 'text'], ['dangerSurface']],
  [['cautionText', 'text'], ['cautionSurface']],
];

/** Icons, a maker's mark, the edge of a control: 3:1. */
const SHAPES: [ThemeColor[], ThemeColor[]][] = [
  [['mark'], ['markDisc', 'card', 'surface']],
  [['ink'], ['background', 'card', 'surface']],
  [['textFaint'], ['surface']],
];

for (const scheme of ['light', 'dark'] as Scheme[]) {
  const C = Palettes[scheme];
  const page = seen(C.background);
  describe(`the colours, ${scheme === 'light' ? 'by day' : 'by night'}`, () => {
    for (const [table, floor, what] of [
      [WORDS, 4.5, 'words'],
      [SHAPES, 3, 'shapes'],
    ] as const) {
      it(`${what} read at ${floor}:1 or better wherever they are put`, () => {
        for (const [inks, grounds] of table) {
          for (const ink of inks) {
            for (const ground of grounds) {
              const got = contrast(seen(C[ink], page), seen(C[ground], page));
              assert.ok(got >= floor, `${ink} on ${ground}: ${got.toFixed(2)}:1`);
            }
          }
        }
      });
    }

    it('the words on glass read over the page behind it', () => {
      const glass = seen(C.glass, page);
      assert.ok(contrast(seen(C.text), glass) >= 4.5);
      assert.ok(contrast(seen(C.textMuted), glass) >= 4.5);
    });
  });
}

describe('the night', () => {
  it('says depth by lightness: page, card, surface, pressed, each a step up', () => {
    const C = Palettes.dark;
    const steps = (['background', 'card', 'surface', 'surfacePressed', 'raised'] as const).map((k) => luminance(seen(C[k])));
    for (let i = 1; i < steps.length; i++) assert.ok(steps[i] > steps[i - 1]);
  });

  it('names every colour the day does', () => {
    assert.deepEqual(Object.keys(Palettes.dark).sort(), Object.keys(Palettes.light).sort());
  });
});
