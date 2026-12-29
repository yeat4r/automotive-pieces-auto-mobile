import type { Compared } from '@/api/product';
import { fold } from '@/lib/words';

/** One characteristic across the parts being weighed: `null` where the shop has not written it. */
export type CompareRow = { label: string; values: (string | null)[]; same: boolean };

/** Whether every part says the same. Something not written is not the same as something written. */
const alike = (values: (string | null)[]) => values.every((v) => v !== null && fold(v) === fold(values[0] ?? ''));

/**
 * The characteristics worth setting side by side: those at least two of the
 * parts have, in the order this part has them. One that a single part has
 * compares with nothing, and is on that part's own page.
 *
 * A label is the shop's own words, so "Épaisseur" and "epaisseur" are one.
 */
export function specsToCompare(parts: Pick<Compared, 'specs'>[]): CompareRow[] {
  const labels = new Map<string, string>();
  for (const part of parts) for (const { label } of part.specs) if (!labels.has(fold(label))) labels.set(fold(label), label);
  return [...labels].flatMap(([key, label]) => {
    const values = parts.map((part) => part.specs.find((s) => fold(s.label) === key)?.value ?? null);
    return values.filter((v) => v !== null).length > 1 ? [{ label, values, same: alike(values) }] : [];
  });
}

/** Which one costs least, when one does: with two at the same price nobody is "le moins cher". */
export function cheapest(parts: { price: number }[]): number | null {
  const least = Math.min(...parts.map((p) => p.price));
  const at = parts.flatMap((p, i) => (p.price === least ? [i] : []));
  return parts.length > 1 && at.length === 1 ? at[0] : null;
}
