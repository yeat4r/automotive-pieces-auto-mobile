import { Share } from 'react-native';

import type { Product } from '@/api/catalogue';
import { API_BASE_URL } from '@/constants/config';

/** A part, sent to somebody: its name and its page on the shop's website. */
export function sharePart(part: Pick<Product, 'name' | 'slug'>) {
  Share.share({ message: `${part.name} — ${API_BASE_URL}/produit/${part.slug}` }).catch(() => undefined);
}

/** The part a question to the shop is about, as that page shows it (app/demande). */
export const askedAbout = (part: Pick<Product, 'sku' | 'name' | 'familySlug' | 'imageUrl'>) => ({
  sku: part.sku,
  name: part.name,
  family: part.familySlug,
  ...(part.imageUrl ? { image: part.imageUrl } : {}),
});
