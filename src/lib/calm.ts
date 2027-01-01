/** A frame later than this was held up by something. Two and a half of a quick phone's, one and a half of any other's. */
const LATE = 25;
/** So many on time in a row, and whatever it was is over. */
const ENOUGH = 3;

/**
 * Tell when the phone has stopped working: a few frames in a row on time.
 *
 * Mounting a page holds the drawing up, and what moves meanwhile moves in
 * jerks. So what is about to move waits for it, a moment: `most`
 * milliseconds, after which it goes whatever the phone is doing. Returns what
 * calls it off.
 */
export function whenCalm(tell: () => void, most = 420): () => void {
  const start = Date.now();
  let last = start;
  let onTime = 0;
  let next = requestAnimationFrame(function look() {
    const now = Date.now();
    onTime = now - last <= LATE ? onTime + 1 : 0;
    last = now;
    if (onTime >= ENOUGH || now - start >= most) tell();
    else next = requestAnimationFrame(look);
  });
  return () => cancelAnimationFrame(next);
}
