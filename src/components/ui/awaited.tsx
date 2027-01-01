import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import type { ApiFailure } from '@/api/client';
import { useWaited } from '@/hooks/use-waited';
import { useI18n } from '@/i18n/provider';
import { Move } from '@/lib/motion';
import { Ghost } from './skeleton';
import { Failed, Loading } from './states';

const FILL = { flex: 1 };

/** What hooks/use-resource and hooks/use-live both give. */
type Answer<T> = { status: 'loading' } | { status: 'failed'; failure: ApiFailure; retry: () => void } | { status: 'loaded'; data: T };

/**
 * A page that is about one answer of the shop's: the wait, what went wrong,
 * or the page. The wait goes out as the page comes up in its place, and an
 * answer that was already here brings its page with no movement at all.
 *
 * `ghost` is the page's own shape in grey, where it has one that is known
 * beforehand; otherwise the gauge (ui/states). `failed` is for the failures a
 * page has words of its own about; null leaves it to the usual screen.
 */
export function Awaited<T>({ answer, ghost, failed, children }: { answer: Answer<T>; ghost?: ReactNode; failed?: (failure: ApiFailure) => ReactNode; children: (data: T) => ReactNode }) {
  const { t } = useI18n();
  const loading = answer.status === 'loading';
  const waited = useWaited(loading);
  return (
    <View style={FILL}>
      {loading ? (
        <Animated.View key="wait" exiting={waited ? Move.melts : undefined} style={FILL}>
          {ghost ? (
            <View accessible accessibilityRole="progressbar" accessibilityLabel={t('state.loading')} style={FILL}>
              <Ghost>{ghost}</Ghost>
            </View>
          ) : (
            <Loading />
          )}
        </Animated.View>
      ) : (
        <Animated.View key="here" entering={waited ? Move.comes : undefined} style={FILL}>
          {answer.status === 'failed' ? (failed?.(answer.failure) ?? <Failed failure={answer.failure} onRetry={answer.retry} />) : children(answer.data)}
        </Animated.View>
      )}
    </View>
  );
}
