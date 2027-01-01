import { useCallback, useState, type ReactElement, type ReactNode } from 'react';
import { Platform, RefreshControl, type RefreshControlProps } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';

import { refreshAll } from '@/api/refresh';
import { PullGauge } from '@/components/ui/pull-gauge';
import { useTheme } from '@/hooks/use-theme';

const everything = () => refreshAll({ hard: true });

/**
 * Pull a screen down to read the shop again — every resource on it, and the
 * ones in the other tabs too, straight from the shop rather than the cache.
 *
 * `refreshControl` is for the ScrollView or FlatList whose place `y` follows.
 * `gauge` goes after it, over the page: on the iPhone it is what the pull
 * uncovers (ui/pull-gauge), `top` being where the page's own words start.
 * Android has its disc, which comes down over the page by itself.
 */
export function usePullRefresh(y: SharedValue<number>, { top = 0, onPicture = false, run = everything }: { top?: number; onPicture?: boolean; run?: () => Promise<unknown> } = {}): { refreshControl: ReactElement<RefreshControlProps>; gauge: ReactNode } {
  const { C } = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await run();
    } finally {
      setRefreshing(false);
    }
  }, [run]);
  const ios = Platform.OS === 'ios';
  return {
    refreshControl: <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ios ? 'transparent' : C.accent} colors={[C.onAccent]} progressBackgroundColor={C.accent} progressViewOffset={ios ? undefined : top} />,
    gauge: ios ? <PullGauge y={y} busy={refreshing} top={top + 9} onPicture={onPicture} /> : null,
  };
}
