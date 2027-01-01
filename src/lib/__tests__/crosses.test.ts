import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { apart } from '@/lib/crosses';

const drawn = 'src/illustrations/drawn/';
const art = (name: string) => readFileSync(`${drawn}${name}.ts`, 'utf8');

describe('the red crosses of a drawing', () => {
  it('are found in the ones that have them, three or two to a drawing', () => {
    const counts = Object.fromEntries(['adresse-gps', 'carte-grise-vin', 'cle-vehicule', 'conseil-photo', 'empty-basket', 'reference-piece', 'telephone-verrou'].map((n) => [n, apart(art(n)).crosses.length]));
    assert.deepEqual(counts, { 'adresse-gps': 3, 'carte-grise-vin': 3, 'cle-vehicule': 2, 'conseil-photo': 3, 'empty-basket': 3, 'reference-piece': 3, 'telephone-verrou': 3 });
  });
  it('leave it with both their strokes, and nothing else does', () => {
    for (const file of readdirSync(drawn)) {
      const xml = readFileSync(drawn + file, 'utf8');
      const { still, crosses, box } = apart(xml);
      const paths = (s: string) => (s.match(/<(path|rect|circle|ellipse|polygon)/g) ?? []).length;
      assert.equal(paths(xml) - paths(still), crosses.length * 2, file);
      for (const c of crosses) assert.ok(c.x > box.x && c.x < box.x + box.width && c.y > box.y && c.y < box.y + box.height && c.arm > 3 && c.arm < 12, file);
    }
  });
  it('knows where they are and how long their arms', () => {
    assert.deepEqual(apart(art('adresse-gps')).crosses[0], { x: 30, y: 34, arm: 5.5, line: 2.8 });
  });
});
