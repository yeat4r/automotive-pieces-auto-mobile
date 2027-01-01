import { useSegments } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SYSTEM_TAB_BAR, tabBarFootprint } from '@/components/tab-bar';
import { Spacing } from '@/constants/theme';
import { useToast } from '@/store/toast';

/** The system's tab bar over its safe area, and where it ends on a phone that has none. */
const SYSTEM_BAR = 50;
const SYSTEM_LEAST = 76;

/**
 * How far up from the foot of the screen something may float over any page: a
 * message, the basket's bar. Over the tab bar where there is one, over the
 * page's own bar where that stands higher (hooks/use-toast-above), and
 * otherwise clear of the phone's own line.
 */
export function useFootRoom() {
  const insets = useSafeAreaInsets();
  const above = useToast((s) => s.above);
  const inTabs = (useSegments() as string[])[0] === '(tabs)';
  const bar = !inTabs ? insets.bottom + Spacing.two : SYSTEM_TAB_BAR ? Math.max(insets.bottom + SYSTEM_BAR, SYSTEM_LEAST) : tabBarFootprint(insets.bottom);
  return { room: Math.max(above, bar), inTabs };
}
