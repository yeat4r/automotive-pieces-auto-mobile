import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';

import { whenCalm } from '../calm';

// A phone whose frames come when the test says.
let now = 0;
let waiting: ((at: number) => void) | null = null;
const real = { now: Date.now, ask: globalThis.requestAnimationFrame, drop: globalThis.cancelAnimationFrame };
beforeEach(() => {
  now = 1000;
  waiting = null;
  Date.now = () => now;
  globalThis.requestAnimationFrame = (look) => ((waiting = look), 1);
  globalThis.cancelAnimationFrame = () => void (waiting = null);
});
afterEach(() => {
  Date.now = real.now;
  globalThis.requestAnimationFrame = real.ask;
  globalThis.cancelAnimationFrame = real.drop;
});
const frames = (...apart: number[]) => {
  for (const ms of apart) {
    now += ms;
    const look = waiting;
    waiting = null;
    look?.(now);
  }
};

test('three frames on time and it tells, once', () => {
  let told = 0;
  whenCalm(() => told++);
  frames(16, 17);
  assert.equal(told, 0);
  frames(16);
  assert.equal(told, 1);
  frames(16, 16, 16, 16);
  assert.equal(told, 1);
});

test('a frame held up by work starts the count again', () => {
  let told = 0;
  whenCalm(() => told++);
  frames(16, 16, 90, 16, 16);
  assert.equal(told, 0);
  frames(16);
  assert.equal(told, 1);
});

test('a phone that never stops working is not waited for', () => {
  let told = 0;
  whenCalm(() => told++, 240);
  frames(60, 60, 60);
  assert.equal(told, 0);
  frames(60);
  assert.equal(told, 1);
});

test('called off, it says nothing', () => {
  let told = 0;
  const off = whenCalm(() => told++);
  frames(16, 16);
  off();
  frames(16, 16, 16);
  assert.equal(told, 0);
});
