import { Image } from 'expo-image';
import { useCallback } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { catalogueApi, type PartsBrand } from '@/api/catalogue';
import { Arrive } from '@/components/arrive';
import { API_BASE_URL } from '@/constants/config';
import { familyFor, Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useComing } from '@/hooks/use-coming';
import { themed, useTheme } from '@/hooks/use-theme';
import { useResource } from '@/hooks/use-resource';
import { useI18n } from '@/i18n/provider';
import { Fold } from './fold';
import { findMark, MarkGlyph } from './make-logo';
import { PressScale } from './press-scale';
import { Rail } from './rail';
import { Ghost, Skeleton } from './skeleton';
import { Text } from './text';
import { ZoomFrom, ZoomLink } from './zoom';

/**
 * "Nos marques" — the parts makers the shop actually carries, most parts
 * first, each a door to that maker's parts.
 *
 * The mark is the one uploaded in /admin/catalogue/marques; then the maker's
 * real mark where one is on record (illustrations/marques); otherwise the
 * name set in type. Never a drawn stand-in: that would be an invented
 * trademark. Four empty tiles until the list is in, and nothing at all when
 * the shop carries no branded parts — an empty strip is worse than none.
 */
export function BrandStrip({ gap, style }: { gap?: number; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const load = useCallback((signal: AbortSignal) => catalogueApi.brands(signal), []);
  const brands = useResource(load);
  const come = useComing(brands.status === 'loaded');
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const list = brands.status === 'loaded' ? brands.data : [];

  return (
    <Fold open={brands.status === 'loading' || list.length > 0} gap={gap}>
      <View style={style}>
        <Text style={[styles.title, { fontFamily: familyFor('heading', rtl), textAlign: rtl ? 'right' : 'left' }]}>{t('look.brands')}</Text>
        <Rail contentContainerStyle={[styles.row, row]}>
          {brands.status === 'loading' ? (
            <Ghost leaves style={[styles.ghosts, row]}>
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} style={styles.ghost} />
              ))}
            </Ghost>
          ) : (
            list.map((b, i) => (
              <Arrive key={b.id} by={come} order={Math.min(i, 5) * 0.5} rise={18}>
                <BrandTile brand={b} />
              </Arrive>
            ))
          )}
        </Rail>
      </View>
    </Fold>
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

const useStyles = themed(({ C, Elevation }) => ({
  title: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: Spacing.three, fontSize: 20, lineHeight: 26, color: C.text },
  // From edge to edge: a tile goes out of the screen, not out of a margin.
  row: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingTop: Spacing.two + Spacing.one, paddingBottom: Spacing.one },
  ghosts: { gap: Spacing.two },
  ghost: { width: 104, height: 56, borderRadius: Radius.tile },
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
  // By night an uploaded logo keeps the white it was made for.
  plate: { backgroundColor: C.plate },
  logo: { width: 84, height: 32 },
  markRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  // A maker's name as a wordmark stand-in would be invented; plain heavy
  // type says the name and nothing more.
  word: { fontFamily: Fonts.headingStrong, fontSize: 16, color: C.mark, fontStyle: 'italic' },
}));
