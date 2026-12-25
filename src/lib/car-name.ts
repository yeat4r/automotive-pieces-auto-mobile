/** As much of a saved car as its name takes. */
type Car = { engineId: string; makeName: string; modelName: string };

/** "Série 1 (E87)" → "Série 1": the generation the catalogue files it under goes. */
const plain = (model: string) => model.replace(/\s*\([^()]*\)\s*$/, '') || model;

/**
 * What a customer calls their car — "BMW Série 1" — for a sentence about it:
 * "Compatible avec votre BMW Série 1". They chose the generation themselves,
 * and the page says it in full above; in the sentence it took a second line to
 * stand on alone.
 *
 * It stays when another car in the garage would go by the same name: then it
 * is the word that says which of the two is meant.
 *
 * A short last word is held to the one before it — "Série 1", "Clio IV" —
 * so a line never starts with a number on its own.
 */
export function shortCarName(car: Car | null, garage: readonly Car[] = []): string {
  if (!car) return '';
  const short = `${car.makeName} ${plain(car.modelName)}`;
  const twin = garage.some((other) => other.modelName !== car.modelName && `${other.makeName} ${plain(other.modelName)}` === short);
  return (twin ? `${car.makeName} ${car.modelName}` : short).replace(/ (\S{1,4})$/, '\u00a0$1');
}
