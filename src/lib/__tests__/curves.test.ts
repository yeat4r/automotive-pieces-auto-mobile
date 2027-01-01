import assert from 'node:assert/strict';
import { test } from 'node:test';

import { between, landing, rubber, sprung } from '../curves';

const over = (duration: number, dampingRatio: number) => Array.from({ length: 200 }, (_, i) => sprung((i * duration * 2) / 199, { duration, dampingRatio }));

test('a spring on a clock starts from nothing and is there at the end of its time', () => {
  for (const [duration, give] of [[420, 1], [500, 0.84], [560, 0.66]] as const) {
    assert.equal(sprung(0, { duration, dampingRatio: give }), 0);
    assert.equal(sprung(-50, { duration, dampingRatio: give }), 0);
    assert.ok(Math.abs(sprung(duration, { duration, dampingRatio: give }) - 1) < 0.01, `${duration}, ${give}`);
  }
});

test('one that gives nothing never goes past its end, one that gives goes past it by what springs go past it', () => {
  assert.ok(Math.max(...over(520, 1)) <= 1);
  const past = (give: number) => Math.exp((-Math.PI * give) / Math.sqrt(1 - give * give));
  assert.ok(Math.abs(Math.max(...over(500, 0.66)) - 1 - past(0.66)) < 0.003);
  assert.ok(Math.abs(Math.max(...over(500, 0.84)) - 1 - past(0.84)) < 0.003);
});

test('between two times: nothing before, all of it after, half at the middle', () => {
  assert.deepEqual([0, 100, 200, 300, 900].map((t) => between(t, 100, 300)), [0, 0, 0.5, 1, 1]);
});

test('a short quick flick goes as far as a long slow drag', () => {
  assert.equal(landing(40, 800), 200);
  assert.equal(landing(200, 0), 200);
});

test('pulled past its end it follows less and less, and never further than it may', () => {
  assert.equal(rubber(0, 60), 0);
  assert.ok(rubber(40, 60) < 40 * 0.55 && rubber(40, 60) > rubber(20, 60));
  assert.ok(rubber(1e6, 60) < 60);
});
