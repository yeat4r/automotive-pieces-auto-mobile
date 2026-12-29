/* global test, expect */
import { complaints, open, pieces, who, words } from './phone';

/**
 * The rows of a page turn themselves for Arabic. Its header, the way it is
 * pushed back out and, on iOS 26, the tab bar are the phone's own, and have
 * to be told: the way back stands on the right of every page or of none.
 */
test.each([
  ['fr', 'ltr', 'Compatible avec votre BMW'],
  ['ar', 'rtl', 'متوافقة مع سيارتك'],
])('%s: the header and the tab bar read %s', async (locale, way, verdict) => {
  await open(`/produit/${who.part.slug}`, { locale });
  expect(words()).toContain(verdict);
  const headers = pieces(/ScreenStackHeaderConfig/);
  expect(headers.length).toBeGreaterThan(0);
  expect(headers.map((h) => h.props.direction)).toEqual(headers.map(() => way));
  // The system's own bar is there from iOS 26 on; before, the bar is ours and turns its row itself.
  expect(pieces(/TabsHost/).map((bar) => bar.props.layoutDirection)).toEqual(parseInt(global.IPHONE, 10) >= 26 ? [way] : []);
  expect(complaints).toEqual([]);
});
