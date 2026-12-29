import { useMemo } from 'react';
import { Platform } from 'react-native';

import { familyFor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';

/**
 * How every stack draws its header — the root's and each tab's own
 * (components/tab-header) — so a part page looks the same whichever tab it
 * was opened in.
 *
 * Headers of the page's own colour, the reference's chrome — white with navy
 * type by day: a navy bar on every page read as a second hero the design
 * never had.
 *
 * Android gets the iPhone's manners, so the two builds are one app: titles
 * centred, and a page that slides in from the side over the one it came
 * from (react-native-screens' `ios_from_right`) instead of Material's fade
 * up from the bottom. In Arabic it comes from the other side, where the way
 * back is; the iPhone does that by itself (`LocaleProvider`, app/_layout).
 */
const android = Platform.OS === 'android';

/** The browser's header takes no direction: in Arabic its three parts are put in the other order. */
const TURNED = {
  headerLeftContainerStyle: { order: 3 },
  headerTitleContainerStyle: { order: 2 },
  headerRightContainerStyle: { order: 1, justifyContent: 'flex-start' },
};

export function useStackOptions() {
  const { C } = useTheme();
  const { rtl, t } = useI18n();
  return useMemo(
    () => ({
      headerStyle: { backgroundColor: C.background },
      // Said outright: since SDK 58 an iOS 26 header is see-through unless
      // told otherwise, and the page would start underneath it.
      headerTransparent: false,
      headerTintColor: C.text,
      headerShadowVisible: false,
      headerTitleStyle: { fontFamily: familyFor('heading', rtl), fontSize: 18 },
      headerBackButtonDisplayMode: 'minimal' as const,
      // What a screen reader says for the arrow. Without it the label is
      // the previous route's name, and from any tab that is "(tabs)".
      headerBackTitle: t('common.back'),
      contentStyle: { backgroundColor: C.background },
      ...(android
        ? { headerTitleAlign: 'center' as const, animation: rtl ? ('ios_from_left' as const) : ('ios_from_right' as const) }
        : {}),
      ...(Platform.OS === 'web' && rtl ? TURNED : {}),
    }),
    [C, rtl, t],
  );
}
