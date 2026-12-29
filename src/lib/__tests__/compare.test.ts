import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cheapest, specsToCompare } from '../compare';

const specs = (...rows: [string, string][]) => ({ specs: rows.map(([label, value]) => ({ label, value })) });

test('only what two parts say is set side by side, in the order of the first', () => {
  const rows = specsToCompare([specs(['Épaisseur', '17 mm'], ['Hauteur', '53 mm'], ['Poids', '1 kg']), specs(['epaisseur', '18 mm'], ['Hauteur', '53 mm']), specs(['Couleur', 'noir'])]);
  assert.deepEqual(rows, [
    { label: 'Épaisseur', values: ['17 mm', '18 mm', null], same: false },
    { label: 'Hauteur', values: ['53 mm', '53 mm', null], same: false },
  ]);
});

test('the same is said to be the same, and a blank never is', () => {
  assert.equal(specsToCompare([specs(['Hauteur', '53 mm']), specs(['Hauteur', '53  MM'])])[0].same, true);
  assert.equal(specsToCompare([specs(['Hauteur', '53 mm']), specs(['Hauteur', '53 mm']), specs()])[0].same, false);
  assert.deepEqual(specsToCompare([specs(), specs()]), []);
});

test('the cheapest is one part, or nobody', () => {
  assert.equal(cheapest([{ price: 89 }, { price: 94 }]), 0);
  assert.equal(cheapest([{ price: 94 }, { price: 89 }, { price: 91 }]), 1);
  assert.equal(cheapest([{ price: 89 }, { price: 89 }, { price: 94 }]), null);
  assert.equal(cheapest([{ price: 89 }]), null);
});
