import { useCallback, type RefObject } from 'react';
import { AccessibilityInfo, type HostInstance } from 'react-native';

import type { Product } from '@/api/catalogue';
import { useI18n } from '@/i18n/provider';
import { useBasketBar } from '@/store/basket-bar';
import { useCart } from '@/store/cart';
import { useToast } from '@/store/toast';

/**
 * Put a part in the basket and say so, with a way to get there.
 *
 * One function for the product page, the "+" on a part in a list and
 * "commander à nouveau", so it is said the same wherever the tap came from:
 * the basket's bar comes up over the tab bar with the part on its pile and
 * what it all comes to (components/basket-bar) — and the customer stays where
 * they were. Jumping to the basket after every add is the desktop habit that
 * makes adding three parts a six-screen round trip.
 *
 * It does not decide whether a part SHOULD be added. A part listed as not
 * fitting the customer's car asks first, and that question is asked by the
 * screen that knows it is asking — see the product page.
 */
export function useAddToCart() {
  const add = useCart((s) => s.add);
  const show = useToast((s) => s.show);
  const { t } = useI18n();

  return useCallback(
    (
      product: Pick<Product, 'id' | 'slug' | 'name' | 'sku' | 'brand' | 'familySlug' | 'imageUrl'>,
      qty = 1,
      options: {
        /** The caller says it itself (the product page's island). */
        silent?: boolean;
        /** The part's picture where it is on the screen: it is what flies to the basket. */
        from?: RefObject<HostInstance | null>;
      } = {},
    ) => {
      if (!add(product, qty)) {
        show({ message: t('product.cartFull'), tone: 'neutral' });
        return false;
      }
      if (options.silent) return true;
      AccessibilityInfo.announceForAccessibility(t('product.added'));
      useToast.getState().hide();
      const said = { productId: product.id, slug: product.familySlug, imageUrl: product.imageUrl };
      const at = options.from?.current;
      if (at) at.measureInWindow((x, y, width, height) => useBasketBar.getState().show({ ...said, from: width ? { x, y, width, height } : null }));
      else useBasketBar.getState().show(said);
      return true;
    },
    [add, show, t],
  );
}
