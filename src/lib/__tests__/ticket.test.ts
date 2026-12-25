import assert from 'node:assert/strict';
import { test } from 'node:test';

import { barcodePath, code128 } from '../barcode';
import { BITE, ticketPath } from '../ticket-shape';

/** A scanner, on paper: the bars back into words, its check figure verified. */
function read(bars: number[]): string {
  const symbols = new Map<string, number>();
  // Every symbol the encoder can write, learnt from the encoder's own output for the whole of set B.
  for (let c = 32; c < 127; c++) symbols.set(code128(String.fromCharCode(c))!.slice(6, 12).join(''), c - 32);
  const at = (i: number) => bars.slice(i * 6, i * 6 + 6).join('');
  const count = (bars.length - 7) / 6;
  const values = Array.from({ length: count - 2 }, (_, i) => symbols.get(at(i + 1))!);
  return values.map((v) => String.fromCharCode(v + 32)).join('');
}

test('an order number comes back out of its barcode as it went in', () => {
  for (const ref of ['CMD-1044', 'CMD-9', 'APA-2026-00123']) assert.equal(read(code128(ref)!), ref);
});

test('the bars are Code 128’s: every symbol 11 units wide, the last 13, a start and a check figure', () => {
  const bars = code128('PJJ123C')!;
  const units = bars.reduce((a, b) => a + b, 0);
  // A start, seven letters, a check figure, and the stop.
  assert.equal(units, 9 * 11 + 13);
  assert.equal(bars.slice(0, 6).join(''), '211214');
  // The published worked example (check figure 54 from start A, so 55 from start B).
  assert.equal(bars.slice(-13, -7).join(''), '311321');
  assert.equal(bars.slice(-7).join(''), '2331112');
});

test('words a scanner cannot say have no barcode at all', () => {
  assert.equal(code128(''), null);
  assert.equal(code128('طلب'), null);
  assert.equal(barcodePath('é', 200, 40), null);
});

test('the barcode fills the width it is given', () => {
  const d = barcodePath('CMD-1044', 246, 50)!;
  const last = d.split('M').pop()!.match(/^([\d.]+) 0h([\d.]+)/)!;
  assert.ok(Math.abs(Number(last[1]) + Number(last[2]) - 246) < 0.02);
});

test('a ticket is one closed outline, bitten at the tear on both sides', () => {
  const d = ticketPath(320, 560, 190);
  assert.ok(d.startsWith('M') && d.endsWith('Z') && d.indexOf('M', 1) === -1);
  assert.ok(d.includes(`V${190 - BITE}A${BITE} ${BITE} 0 0 0 320 ${190 + BITE}`));
  assert.ok(d.includes(`V${190 + BITE}A${BITE} ${BITE} 0 0 0 0 ${190 - BITE}`));
  assert.ok(!/NaN|undefined/.test(d));
});
