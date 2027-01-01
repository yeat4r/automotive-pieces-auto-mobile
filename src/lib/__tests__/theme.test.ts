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
  [['text', 'textMuted', 'textFaint'], ['background', 'card']],
  [['text', 'textMuted'], ['surface', 'surfacePressed', 'raised']],
  [['text'], ['button', 'buttonPressed']],
  [['textInverse', 'onDarkMuted'], ['deep', 'slab', 'slabPressed']],
  [['textInverse'], ['avatar']],
  // The studio a part is shown in carries a page's title and its line.
  [['text', 'textMuted'], ['stage', 'stageLight']],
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
  // What is written on a key that cannot be pressed yet.
  [['textFaint'], ['button']],
];

/** A key's face, the same under the finger, and its side: the side is what makes it a key. */
const KEYS: [ThemeColor, ThemeColor, ThemeColor][] = [
  ['accent', 'accentPressed', 'accentEdge'],
  ['button', 'buttonPressed', 'buttonEdge'],
  ['dangerFill', 'dangerPressed', 'dangerEdge'],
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

    it('a key stands on a side darker than its face, in its own colour', () => {
      for (const [face, pressed, edge] of KEYS) {
        const step = contrast(seen(C[face]), seen(C[edge]));
        assert.ok(luminance(seen(C[edge])) < luminance(seen(C[face])) && step >= 1.25, `${edge} under ${face}: ${step.toFixed(2)}:1`);
        assert.ok(luminance(seen(C[edge])) < luminance(seen(C[pressed])), `${edge} under ${pressed}`);
      }
    });

    it('the words on glass read over the page behind it', () => {
      const glass = seen(C.glass, page);
      assert.ok(contrast(seen(C.text), glass) >= 4.5);
      assert.ok(contrast(seen(C.textMuted), glass) >= 4.5);
    });
  });
}

/** The greys: page, card, words, lines. Nothing in them leans to the shop's navy, by day or by night. */
const GREYS: ThemeColor[] = ['text', 'textMuted', 'textFaint', 'onDarkMuted', 'background', 'card', 'surface', 'surfacePressed', 'raised', 'button', 'buttonPressed', 'buttonEdge', 'border', 'slab', 'slabPressed', 'ink', 'onInk', 'onAccent', 'stage', 'stageLight', 'disc', 'discLight', 'mark', 'markDisc', 'glass', 'glassSolid', 'glassRim', 'glassEdge', 'glassPressed', 'veil', 'veilSolid', 'switchOff', 'mapGround', 'mapShade', 'scrim', 'ripple', 'shimmer'];
for (const scheme of ['light', 'dark'] as Scheme[]) {
  it(`the greys are grey, ${scheme === 'light' ? 'by day' : 'by night'}`, () => {
    const C = Palettes[scheme];
    for (const key of GREYS) {
      const [r, g, b] = C[key].startsWith('#') ? seen(C[key]) : C[key].match(/[\d.]+/g)!.map(Number);
      assert.ok(Math.max(r, g, b) - Math.min(r, g, b) <= 6, `${key} is not a grey: ${C[key]}`);
    }
  });
}

describe('the day', () => {
  it('is a card on a page: white on a shade off white, close enough to float and far enough to be seen', () => {
    const C = Palettes.light;
    assert.equal(C.card, '#ffffff');
    const step = contrast(seen(C.card), seen(C.background));
    assert.ok(step > 1.04 && step < 1.12, step.toFixed(3));
  });
});

describe('the night', () => {
  it('is black', () => {
    const C = Palettes.dark;
    assert.equal(C.background, '#000000');
    assert.equal(C.deep, '#000000');
  });

  it('says depth by lightness: page, card, surface, pressed, each a step up', () => {
    const C = Palettes.dark;
    const steps = (['background', 'card', 'surface', 'surfacePressed', 'raised'] as const).map((k) => luminance(seen(C[k])));
    for (let i = 1; i < steps.length; i++) assert.ok(steps[i] > steps[i - 1]);
  });

  it('names every colour the day does', () => {
    assert.deepEqual(Object.keys(Palettes.dark).sort(), Object.keys(Palettes.light).sort());
  });
});
