import { Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabBlurTarget } from '@/components/blur-target';
import { useStackOptions } from '@/components/stack-options';
import { Text } from '@/components/ui/text';
import { familyFor, Spacing } from '@/constants/theme';
import { themed } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';

/**
 * A tab, as a stack of its own (the owner, October 2026).
 *
 * Each tab keeps what was opened in it. A part opened from the catalogue
 * is still there after a look at the basket or the account: tapping
 * Catalogue again comes back to that part, not to the list it was found
 * in — the way every shop's app behaves. Tapping the tab it is already on
 * goes back to its first screen.
 *
 * The pages a customer browses through (a part, a family, a brand, the
 * search, the parts for a car) are shared by the five tabs — the routes
 * under app/(tabs)/(home,catalogue,garage,panier,compte)/ — and open in
 * whichever tab the customer is in, with the tab bar still under them.
 * The flows that take over the screen (checkout, the picker, sign-in, an
 * order) stay on the root stack, over the tabs.
 *
 * The tab's own first screen carries its title itself, large and part of the
 * page (components/tab-scroll) — the tab navigator draws none on iOS 26,
 * under the system's own bar. Two do without: Accueil, whose navy hero is
 * the top of the screen, and the basket, whose small centred name is drawn
 * here.
 *
 * On Android 12 and later the stack is what the tab bar blurs
 * (components/blur-target).
 */
export function TabStack({ root, title }: { root: string; /** A small name in the middle of a bar, over the page. */ title?: string }) {
  const options = useStackOptions();
  return (
    <TabBlurTarget>
      <Stack screenOptions={options}>
        <Stack.Screen
          name={root}
          options={title ? { header: () => <TabTitle title={title} /> } : { headerShown: false }}
        />
        <Stack.Screen name="recherche" options={{ headerShown: false, animation: 'fade' }} />
      </Stack>
    </TabBlurTarget>
  );
}

function TabTitle({ title }: { title: string }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { rtl } = useI18n();
  return (
    <View style={[styles.header, { paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }]}>
      <Text
        accessibilityRole="header"
        numberOfLines={1}
        style={[styles.title, { fontFamily: familyFor('headingStrong', rtl) }]}
      >
        {title}
      </Text>
    </View>
  );
}

const useStyles = themed(({ C }) => ({
  // The basket's content opens with a large title of its own: the bar is a
  // small centred name over a hairline, as a shop's app draws it.
  header: { backgroundColor: C.background, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border },
  title: { minHeight: 52, lineHeight: 52, paddingHorizontal: Spacing.three, fontSize: 17, textAlign: 'center', color: C.text },
}));
