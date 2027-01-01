import { Feather } from '@expo/vector-icons';
import { type Href, useRouter } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Brand, Spacing, Tap } from '@/constants/theme';
import { useI18n } from '@/i18n/provider';

/** The way back from a page that opens on a photograph, with no bar over it: smoked, so that it reads on an evening sky and on a black one. */
export function PhotoBack({ otherwise }: { /** Where it goes when the page was opened from a link. */ otherwise: Href }) {
  const { t, rtl } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('common.back')}
      onPress={() => (router.canGoBack() ? router.back() : router.replace(otherwise))}
      style={({ pressed }) => [styles.back, { top: insets.top + Spacing.two }, rtl ? { right: Spacing.three } : { left: Spacing.three }, pressed && styles.pressed]}
    >
      <Feather name={rtl ? 'arrow-right' : 'arrow-left'} size={22} color={Brand.white} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  back: { position: 'absolute', width: Tap.min, height: Tap.min, borderRadius: Tap.min / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(60,60,64,0.5)' },
  pressed: { backgroundColor: 'rgba(90,90,96,0.6)' },
});
