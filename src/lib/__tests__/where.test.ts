import assert from 'node:assert/strict';
import { test } from 'node:test';

import { whereIs } from '../where';

type View = NonNullable<Parameters<typeof whereIs>[0]>;
const view = (measureInWindow: View['measureInWindow']): View => ({ measureInWindow });

test('where something is, in the window', async () => {
  assert.deepEqual(await whereIs(view((tell) => tell(16, 300, 170, 240))), { x: 16, y: 300, width: 170, height: 240 });
});

test('nothing for what is not drawn, or has no size', async () => {
  assert.equal(await whereIs(null), null);
  assert.equal(await whereIs(view((tell) => tell(0, 0, 0, 0))), null);
});

test('it answers even when the phone does not: a page that opens and an order that is placed wait for it', async () => {
  const since = Date.now();
  assert.equal(await whereIs(view(() => {})), null);
  assert.ok(Date.now() - since < 400);
});
