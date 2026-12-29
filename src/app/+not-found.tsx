import { Stack, useRouter } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Spacing } from '@/constants/theme';
import { themed } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { CarKey } from '@/illustrations/car-key';

/**
 * An address the app does not have, which an old link can still name.
 *
 * The router brings a page of its own for this, in English, on black, with
 * the list of every route of the app one tap away.
 */
export default function NotFound() {
  const styles = useStyles();
  const { t } = useI18n();
  const router = useRouter();
  return (
    <View style={styles.root}>
      <Stack.Screen options={{ title: '' }} />
      <EmptyState art={<CarKey size={108} />} title={t('job.gone')} body={t('job.goneWhy')}>
        <Button label={t('cart.browse')} icon="grid" onPress={() => router.replace('/catalogue')} />
      </EmptyState>
    </View>
  );
}

const useStyles = themed(({ C }) => ({
  root: { flex: 1, justifyContent: 'center', backgroundColor: C.background, paddingHorizontal: Spacing.three },
}));
