/**
 * The outline of a ticket: round at the corners, a bite out of each side
 * where it tears, and a row of smaller ones along its foot, where it was torn
 * from the roll. The page shows through all of them, which is what makes it
 * paper and not a card.
 */
export const BITE = 13;
const CORNER = 26;
const FOOT_CORNER = 14;

export function ticketPath(width: number, height: number, tear: number): string {
  const n = (v: number) => Number(v.toFixed(2));
  const bites = Math.max(3, Math.round((width - FOOT_CORNER) / 52));
  const pitch = (width - FOOT_CORNER) / bites;
  const rx = pitch * 0.345;
  const ry = rx * 0.72;
  let d = `M${CORNER} 0H${n(width - CORNER)}A${CORNER} ${CORNER} 0 0 1 ${n(width)} ${CORNER}`;
  d += `V${n(tear - BITE)}A${BITE} ${BITE} 0 0 0 ${n(width)} ${n(tear + BITE)}`;
  d += `V${n(height - FOOT_CORNER)}A${FOOT_CORNER} ${FOOT_CORNER} 0 0 1 ${n(width - FOOT_CORNER)} ${n(height)}`;
  for (let i = bites - 1; i >= 0; i--) {
    const x = FOOT_CORNER / 2 + pitch * (i + 0.5);
    d += `H${n(x + rx)}A${n(rx)} ${n(ry)} 0 0 0 ${n(x - rx)} ${n(height)}`;
  }
  d += `H${FOOT_CORNER}A${FOOT_CORNER} ${FOOT_CORNER} 0 0 1 0 ${n(height - FOOT_CORNER)}`;
  d += `V${n(tear + BITE)}A${BITE} ${BITE} 0 0 0 0 ${n(tear - BITE)}V${CORNER}A${CORNER} ${CORNER} 0 0 1 ${CORNER} 0Z`;
  return d;
}
