import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import type { ApiFailure } from '@/api/client';
import { API_BASE_URL, APP_ENV } from '@/constants/config';
import { Spacing } from '@/constants/theme';
import { useI18n } from '@/i18n/provider';
import type { DictKey } from '@/i18n/dictionaries';
import { ShopFront, StoppedVan } from '@/illustrations/delivery-art';
import { LockedPhoneArt } from '@/illustrations/lock-art';
import { ReferenceArt } from '@/illustrations/ways-art';
import { Button } from './button';
import { Gauge } from './gauge';
import { Text } from './text';

/**
 * The screens that are not the happy path, which is most of what a parts app
 * actually shows a customer on a workshop's connection.
 */

/**
 * On its way. It waits a moment before it shows: an answer that is already
 * there should not be announced by a flash of a gauge.
 */
export function Loading() {
  const { t } = useI18n();
  return (
    <View style={styles.centre} accessible accessibilityRole="progressbar" accessibilityLabel={t('state.loading')}>
      <Animated.View entering={FadeIn.delay(180).duration(240)}>
        <Gauge />
      </Animated.View>
    </View>
  );
}

/**
 * Nothing here, and why.
 *
 * Always two lines: what is missing, and what the customer can do about it.
 * An empty state that says only "Aucun résultat" leaves someone staring at a
 * blank screen deciding whether the app is broken.
 */
export function Empty({ title, body }: { title: string; body?: string | null }) {
  return (
    <View style={styles.centre}>
      <View style={styles.art}>
        <ReferenceArt width={104} />
      </View>
      <Text variant="sectionTitle" style={styles.centred}>
        {title}
      </Text>
      {body ? (
        <Text variant="hint" style={styles.centred}>
          {body}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * A failure, in the customer's language, saying whose problem it is.
 *
 * The distinction is the whole point: "vérifiez votre connexion" is useless
 * advice when the shop's server is down, and "réessayez dans un instant" is
 * useless when the customer is in a basement. `ApiFailure` carries enough to
 * tell them apart, so the screen does.
 *
 * The HTTP status is never printed. "Erreur 503" tells a customer nothing and
 * tells a developer nothing either, because the one who needs it is reading
 * the server's logs. The drawing says which of the three it is before a word
 * is read: the van stopped on the way, the shop, a phone with a lock on it.
 */
export function Failed({ failure, onRetry }: { failure: ApiFailure; onRetry: () => void }) {
  const { t } = useI18n();
  const router = useRouter();

  // The shop did answer: it no longer knows this phone. Asking again changes
  // nothing; signing in does, and the screen reads itself again on the way back.
  const signedOut = failure.kind === 'unauthorized';
  const [title, body]: [DictKey, DictKey] = signedOut
    ? ['state.signedOutTitle', 'state.signedOutBody']
    : failure.kind === 'offline' || failure.kind === 'timeout'
      ? ['state.offlineTitle', 'state.offlineBody']
      : ['state.serverTitle', 'state.serverBody'];

  return (
    <View style={styles.centre}>
      <View style={styles.art}>{signedOut ? <LockedPhoneArt width={104} /> : title === 'state.offlineTitle' ? <StoppedVan width={168} /> : <ShopFront width={124} />}</View>
      <Text variant="sectionTitle" style={styles.centred}>
        {t(title)}
      </Text>
      <Text variant="hint" style={styles.centred}>
        {t(body)}
      </Text>
      {/* A build that reads the shop on the developer's machine says where it
          looked: it is nearly always the website that is not running. */}
      {APP_ENV === 'development' && title === 'state.offlineTitle' ? (
        <Text variant="hint" selectable style={styles.centred}>
          {`${API_BASE_URL}\nnpm run dev:lan`}
        </Text>
      ) : null}
      {signedOut ? (
        <Button label={t('auth.signIn')} onPress={() => router.push('/compte/connexion')} style={styles.retry} />
      ) : (
        <Button label={t('state.retry')} onPress={onRetry} variant="secondary" style={styles.retry} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  centre: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
  },
  centred: {
    textAlign: 'center',
  },
  art: { marginBottom: Spacing.three },
  retry: {
    marginTop: Spacing.three,
    minWidth: 180,
  },
});
