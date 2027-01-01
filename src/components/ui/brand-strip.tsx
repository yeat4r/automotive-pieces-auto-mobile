import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useCallback } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { catalogueApi, type PartsBrand } from '@/api/catalogue';
import { API_BASE_URL } from '@/constants/config';
import { familyFor, Fonts, Radius, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useResource } from '@/hooks/use-resource';
import { useI18n } from '@/i18n/provider';
import { findMark, MarkGlyph } from './make-logo';
import { PressScale } from './press-scale';
import { Text } from './text';
import { ZoomFrom, ZoomLink } from './zoom';

/**
 * "Nos marques" — the parts makers the shop actually carries, most parts
 * first, each a door to that maker's parts.
 *
 * The mark is the one uploaded in /admin/catalogue/marques; then the maker's
 * real mark where one is on record (illustrations/marques); otherwise the
 * name set in type. Never a drawn stand-in: that would be an invented
 * trademark. Renders nothing until the list is in, and nothing at all when
 * the shop carries no branded parts — an empty strip is worse than none.
 */
export function BrandStrip() {
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const load = useCallback((signal: AbortSignal) => catalogueApi.brands(signal), []);
  const brands = useResource(load);
  if (brands.status !== 'loaded' || brands.data.length === 0) return null;
  const list = rtl ? [...brands.data].reverse() : brands.data;

  return (
    <View style={styles.wrap}>
      <View style={[styles.head, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        <Text style={[styles.title, { fontFamily: familyFor('heading', rtl) }]}>{t('look.brands')}</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {list.map((b) => (
          <BrandTile key={b.id} brand={b} />
        ))}
      </ScrollView>
    </View>
  );
}

function BrandTile({ brand }: { brand: PartsBrand }) {
  const { C, dark } = useTheme();
  const styles = useStyles();
  const mark = findMark('parts', brand.slug) ?? findMark('parts', brand.name);
  return (
    <ZoomLink href={{ pathname: '/marque/[brand]', params: { brand: brand.slug, brandName: brand.name } }}>
      <PressScale accessibilityRole="button" accessibilityLabel={brand.name} style={styles.door} scaleTo={0.96}>
        <ZoomFrom style={[styles.tile, dark && brand.logoUrl ? styles.plate : null]}>
          <>
            {brand.logoUrl ? (
              <Image
                source={{ uri: brand.logoUrl.startsWith('http') ? brand.logoUrl : `${API_BASE_URL}${brand.logoUrl}` }}
                style={styles.logo}
                contentFit="contain"
              />
            ) : mark ? (
              <View style={styles.markRow}>
                <MarkGlyph mark={mark} size={22} color={C.mark} />
                <Text numberOfLines={1} style={styles.word}>
                  {brand.name}
                </Text>
              </View>
            ) : (
              <Text numberOfLines={1} style={styles.word}>
                {brand.name}
              </Text>
            )}
          </>
        </ZoomFrom>
      </PressScale>
    </ZoomLink>
  );
}

/** A row that ends in "see all"-style arrow, for the reference's section heads. */
export function SeeAll({ label, onPress }: { label: string; onPress: () => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { rtl } = useI18n();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={[styles.seeAll, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
      <Text variant="hint" tone={C.text}>
        {label}
      </Text>
      <Feather name={rtl ? 'arrow-left' : 'arrow-right'} size={14} color={C.text} />
    </Pressable>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  wrap: { gap: Spacing.two },
  head: { alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 20, lineHeight: 26, color: C.text },
  row: { gap: Spacing.two, paddingVertical: Spacing.one },
  door: { borderRadius: Radius.tile },
  tile: {
    minWidth: 104,
    height: 56,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.tile,
    backgroundColor: C.card,
    ...Elevation.resting,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { backgroundColor: C.surfacePressed },
  // By night an uploaded logo keeps the white it was made for.
  plate: { backgroundColor: C.plate },
  logo: { width: 84, height: 32 },
  markRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  // A maker's name as a wordmark stand-in would be invented; plain heavy
  // type says the name and nothing more.
  word: { fontFamily: Fonts.headingStrong, fontSize: 16, color: C.mark, fontStyle: 'italic' },
  seeAll: { alignItems: 'center', gap: 4, minHeight: Tap.min },
}));
