type Flight = { promise: Promise<unknown>; stop: AbortController; waiting: number };

/**
 * One request for everybody who wants the same thing at the same time: a
 * fast tap through the picker mounts the next screen while the last one is
 * settling, and a tile starts loading its page before the page is there.
 *
 * It is called off when the last of them has left, and only then: a screen
 * that goes away no longer takes the answer from the one that came after it.
 * Asked without a signal, nobody can leave, and it is always finished.
 */
export function createFlights() {
  const flights = new Map<string, Flight>();

  function join<T>(flight: Flight, signal?: AbortSignal): Promise<T> {
    flight.waiting++;
    if (!signal) return flight.promise as Promise<T>;
    return new Promise<T>((resolve, reject) => {
      const leave = () => {
        const why = signal.reason ?? new DOMException('aborted', 'AbortError');
        if (--flight.waiting === 0) flight.stop.abort(why);
        reject(why);
      };
      if (signal.aborted) return leave();
      signal.addEventListener('abort', leave, { once: true });
      flight.promise.then(resolve as (value: unknown) => void, reject).finally(() => signal.removeEventListener('abort', leave));
    });
  }

  return {
    has: (key: string) => flights.has(key),
    /** `alone`: a request of its own, whoever else is asking. */
    ask<T>(key: string, start: (signal: AbortSignal) => Promise<T>, signal?: AbortSignal, alone = false): Promise<T> {
      const under = flights.get(key);
      if (under && !alone && !under.stop.signal.aborted) return join<T>(under, signal);
      const stop = new AbortController();
      const flight: Flight = { promise: Promise.resolve(), stop, waiting: 0 };
      flight.promise = start(stop.signal).finally(() => {
        if (flights.get(key) === flight) flights.delete(key);
      });
      // Everybody may have left by the time it fails: that is nobody's error.
      flight.promise.catch(() => undefined);
      flights.set(key, flight);
      return join<T>(flight, signal);
    },
  };
}
