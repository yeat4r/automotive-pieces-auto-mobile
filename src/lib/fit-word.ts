/** Montserrat sets a letter about this much of its size wide, averaged over the French names of the catalogue. */
const LETTER = 0.55;

/**
 * A size at which a name's longest word stays whole in the room it has.
 *
 * "Refroidissement" is wider than a quarter of a phone at 12 points, and
 * broke before its last letter; a little tightening buys the last points.
 * Never under 10.
 */
export function fitWord(name: string, room: number, base = 12): { fontSize: number; letterSpacing: number } {
  const longest = Math.max(1, ...name.split(/[\s-]+/).map((w) => w.length));
  const fontSize = Math.max(10, Math.min(base, Math.floor((room * 2) / (longest * LETTER)) / 2));
  return { fontSize, letterSpacing: fontSize >= base ? 0 : fontSize < 11 ? -0.45 : -0.3 };
}

/** Words that announce another one: a name never stops on them. */
const LINKS = new Set(['et', 'de', 'du', 'des', 'd’', "d'", 'la', 'le', 'les', 'à', 'au', 'aux', 'en', 'pour', 'avec', 'and', 'of', 'for', 'with', '&', '/', '-', '–']);

/**
 * A name as two lines can hold it, cut where a person would.
 *
 * Left to itself, a text view stops "Courroie, tendeur et chaine" on "tendeur
 * et…", which announces a word and does not give it. This one says
 * "Courroie, tendeur…". The whole name stays what the screen reader says.
 * Widths are estimated a little wide, so a name that nearly fits is left to
 * the text view.
 */
export function clipName(name: string, room: number, size = 12, lines = 2): string {
  const words = name.trim().split(/\s+/);
  const wide = (s: string) => s.length * size * LETTER * 0.96;
  let line = '';
  let used = 1;
  let kept = 0;
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && wide(next) > room) {
      if (used === lines) break;
      used += 1;
      line = word;
    } else line = next;
    kept += 1;
  }
  if (kept === words.length) return name;
  // The ellipsis needs its own place, and a link word goes with what it announced.
  while (kept > 1 && LINKS.has(words[kept - 1].toLowerCase())) kept -= 1;
  return `${words.slice(0, kept).join(' ').replace(/[,;:]$/, '')}…`;
}
