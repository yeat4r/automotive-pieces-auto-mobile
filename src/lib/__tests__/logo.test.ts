import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LOCKUP, lockupIn, nameOver } from '../logo';

test('a logo fills its box one way and is in the middle of it the other', () => {
  assert.deepEqual(lockupIn({ width: 1340, height: 240 }), { pixel: 1, left: 0, top: 0 });
  assert.deepEqual(lockupIn({ width: 2680, height: 240 }), { pixel: 1, left: 670, top: 0 });
  assert.deepEqual(lockupIn({ width: 670, height: 240 }), { pixel: 0.5, left: 0, top: 60 });
});

test("the launch screen's name goes to the right of the hexagon, and is as small as the logo's", () => {
  const home = { x: 16, y: 68, width: 168, height: 30 };
  const to = nameOver(home, 360);
  const { pixel, left } = lockupIn(home);
  // The middle of the square is inside the words, never on the hexagon.
  assert.ok(to.x > home.x + left + LOCKUP.between * pixel && to.x < home.x + home.width);
  assert.ok(to.y > home.y && to.y < home.y + home.height);
  // 1024 pixels of the one, in a square of 360: the name is a third of a phone's width at most.
  assert.ok(Math.abs(to.scale - (1.6728 * pixel * 1024) / 360) < 1e-9);
  // Twice the logo, twice the name, and the same spot of it.
  const twice = nameOver({ x: 16, y: 68, width: 336, height: 60 }, 360);
  assert.ok(Math.abs(twice.scale - to.scale * 2) < 1e-9 && Math.abs(twice.x - 16 - (to.x - 16) * 2) < 1e-9);
});
