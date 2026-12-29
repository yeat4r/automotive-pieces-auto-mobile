/**
 * Without accents or capitals, as a customer types on a phone: "citroen"
 * finds "Citroën" and "megane" finds "Mégane". `NFD` splits the accent off
 * its letter and the range takes it away.
 */
export const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/** What stands between two words of a part's name. */
const WORD = /[^\s\-/·,.()+'’"«»:;]+/g;
/** Typed on the way from one word to the next: pointing them out in a name says nothing. */
const SMALL = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'et', 'en', 'au', 'aux', 'un', 'une', 'pour', 'avec', 'sur', 'the', 'for', 'of', 'and', 'with', 'من', 'في', 'على']);

export type Piece = { text: string; on: boolean };

/**
 * A name cut where the search met it, so the row can say why it is there:
 * "Filtre à huile" for "filtre hui" is Filtre, à, hui, le — on, off, on, off.
 *
 * A word is met from its start, a plural meets its singular, and a figure is
 * met anywhere: "1330" is in "GDB1330". The rest of the ranking — synonyms,
 * spelling — is the shop's, and what it found another way is left unmarked
 * rather than explained wrongly.
 */
export function matched(text: string, query: string): Piece[] {
  const asked = (fold(query).match(WORD) ?? []).filter((w) => w.length > 1 && !SMALL.has(w));
  const on = new Array<boolean>(text.length).fill(false);
  for (const found of asked.length ? text.matchAll(WORD) : []) {
    const word = found[0];
    // The folded word, and which of its own letters each folded one came from.
    let folded = '';
    const from: number[] = [];
    let at = 0;
    for (const letter of word) {
      const plain = fold(letter);
      for (let i = 0; i < plain.length; i++) from.push(at);
      folded += plain;
      at += letter.length;
    }
    for (const w of asked) {
      const start = folded.startsWith(w) ? 0 : /\d/.test(w) ? folded.indexOf(w) : -1;
      const plural = start < 0 && folded.length > 3 && w.startsWith(folded) && w.length - folded.length < 3;
      if (start < 0 && !plural) continue;
      const first = from[plural ? 0 : start];
      const last = plural || start + w.length >= from.length ? word.length : from[start + w.length];
      on.fill(true, found.index + first, found.index + last);
    }
  }
  const pieces: Piece[] = [];
  for (let i = 0; i < text.length; i++) {
    const piece = pieces[pieces.length - 1];
    if (piece?.on === on[i]) piece.text += text[i];
    else pieces.push({ text: text[i], on: on[i] });
  }
  return pieces;
}
