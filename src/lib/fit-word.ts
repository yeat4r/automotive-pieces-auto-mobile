/**
 * A size at which a name's longest word stays whole in the room it has.
 *
 * "Refroidissement" is wider than a quarter of a phone at 12 points, and
 * broke before its last letter. Montserrat sets a letter about 0.55 of its
 * size wide, averaged over the French names of the catalogue; a little
 * tightening buys the last points. Never under 10.
 */
export function fitWord(name: string, room: number, base = 12): { fontSize: number; letterSpacing: number } {
  const longest = Math.max(1, ...name.split(/[\s-]+/).map((w) => w.length));
  const fontSize = Math.max(10, Math.min(base, Math.floor((room * 2) / (longest * 0.55)) / 2));
  return { fontSize, letterSpacing: fontSize >= base ? 0 : fontSize < 11 ? -0.45 : -0.3 };
}
