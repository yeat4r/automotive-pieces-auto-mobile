import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createFlights } from '../../api/flights';

/** A request that answers when told to, and knows whether it was called off. */
function request() {
  const started: { signal: AbortSignal; answer: (v: string) => void; fail: (e: Error) => void }[] = [];
  const start = (signal: AbortSignal) =>
    new Promise<string>((answer, fail) => {
      started.push({ signal, answer, fail });
      signal.addEventListener('abort', () => fail(signal.reason));
    });
  return { started, start };
}

test('two who ask at once share one request, and both are answered', async () => {
  const { started, start } = request();
  const flights = createFlights();
  const a = flights.ask('x', start, new AbortController().signal);
  const b = flights.ask('x', start, new AbortController().signal);
  assert.equal(started.length, 1);
  started[0].answer('yes');
  assert.deepEqual(await Promise.all([a, b]), ['yes', 'yes']);
  assert.equal(flights.has('x'), false);
});

test('the first one leaving does not take the answer from the second', async () => {
  const { started, start } = request();
  const flights = createFlights();
  const first = new AbortController();
  const a = flights.ask('x', start, first.signal);
  const b = flights.ask('x', start, new AbortController().signal);
  first.abort();
  await assert.rejects(a, { name: 'AbortError' });
  assert.equal(started[0].signal.aborted, false);
  started[0].answer('yes');
  assert.equal(await b, 'yes');
});

test('called off when the last has left, and the next to ask starts again', async () => {
  const { started, start } = request();
  const flights = createFlights();
  const only = new AbortController();
  const a = flights.ask('x', start, only.signal);
  only.abort();
  // Asked again in the same breath, before the first has finished failing.
  const b = flights.ask('x', start, new AbortController().signal);
  await assert.rejects(a, { name: 'AbortError' });
  assert.equal(started[0].signal.aborted, true);
  assert.equal(started.length, 2);
  started[1].answer('again');
  assert.equal(await b, 'again');
});

test('loaded ahead without a signal, it is finished whoever comes and goes', async () => {
  const { started, start } = request();
  const flights = createFlights();
  const ahead = flights.ask('x', start);
  const page = new AbortController();
  const b = flights.ask('x', start, page.signal);
  page.abort();
  await assert.rejects(b, { name: 'AbortError' });
  assert.equal(started[0].signal.aborted, false);
  started[0].answer('yes');
  assert.equal(await ahead, 'yes');
});

test('a failure is everybody’s, and is not kept', async () => {
  const { started, start } = request();
  const flights = createFlights();
  const a = flights.ask('x', start, new AbortController().signal);
  const b = flights.ask('x', start);
  started[0].fail(new Error('no'));
  await assert.rejects(a, { message: 'no' });
  await assert.rejects(b, { message: 'no' });
  assert.equal(flights.has('x'), false);
});
