import { Feather } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { Pressable, View } from 'react-native';

import { vehiclesApi, type Make } from '@/api/vehicles';
import { familyFor, MaxContentWidth, Radius, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useResource } from '@/hooks/use-resource';
import { useI18n } from '@/i18n/provider';
import { fitWord } from '@/lib/fit-word';
import { useTextScale } from '@/lib/text-size';
import { MakeLogo } from './make-logo';
import { PressScale } from './press-scale';
import { Rail } from './rail';
import { Skeleton } from './skeleton';
import { Text } from './text';
import { ZoomFrom, ZoomLink } from './zoom';

/** How many makes the home rail carries; "Voir tout" opens every one. */
const SIZE = 14;
const BADGE = 64;

/**
 * "Marques automobiles" — a rail of car makes on Home (the owner, October
 * 2026), each badge a door straight into the picker at that make: the
 * models, then the engine.
 *
 * The makes the shop has the most parts for first, then the most models —
 * the picker's own order, from real counts. The badge is the make's own
 * mark (illustrations/marques), initials for a make nobody has one for.
 * Nothing at all until the list is in, or when the shop has no vehicle data.
 */
export function MakeRail() {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const load = useCallback((signal: AbortSignal) => vehiclesApi.makes(signal), []);
  const makes = useResource(load);
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  // The badges widen with a larger text setting, by as much as the names grow.
  const k = Math.min(1.45, useTextScale());

  const top = useMemo(
    () =>
      makes.status === 'loaded'
        ? [...makes.data]
            .sort((a, b) => b.partCount - a.partCount || b.modelCount - a.modelCount || a.name.localeCompare(b.name))
            .slice(0, SIZE)
        : [],
    [makes],
  );

  if (makes.status === 'failed' || (makes.status === 'loaded' && top.length === 0)) return null;

  const models = (m: Make): Href => ({ pathname: '/garage/ajouter/[make]', params: { make: m.slug, makeName: m.name, makeId: m.id } });

  return (
    <View style={styles.wrap} testID="make-rail">
      <View style={styles.column}>
        <View style={[styles.head, row]}>
          <Text style={[styles.title, { fontFamily: familyFor('heading', rtl) }]}>{t('look.makesCarousel')}</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push('/garage/ajouter')} hitSlop={8} style={[styles.seeAll, row]}>
            <Text variant="hint" tone={C.text}>
              {t('catalog.seeAll')}
            </Text>
            <Feather name={rtl ? 'arrow-left' : 'arrow-right'} size={14} color={C.text} />
          </Pressable>
        </View>
      </View>
      <Rail contentContainerStyle={[styles.rail, row]}>
        {makes.status === 'loading'
          ? [0, 1, 2, 3, 4].map((i) => (
              <View key={i} style={styles.badge}>
                <Skeleton style={styles.skeleton} />
              </View>
            ))
          : top.map((m) => (
              <ZoomLink key={m.id} href={models(m)}>
                <PressScale accessibilityRole="button" accessibilityLabel={m.name} style={[styles.badge, { width: Math.round(80 * k) }]} scaleTo={0.94}>
                  <ZoomFrom style={styles.mark}>
                    <MakeLogo name={m.name} slug={m.slug} size={BADGE} />
                  </ZoomFrom>
                  <Text variant="hint" tone={C.text} grow={k} numberOfLines={1} style={[styles.name, fitWord(m.name, 80)]}>
                    {m.name}
                  </Text>
                </PressScale>
              </ZoomLink>
            ))}
      </Rail>
    </View>
  );
}

const useStyles = themed(({ C }) => ({
  wrap: { paddingTop: Spacing.four },
  column: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: Spacing.three },
  head: { alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 20, lineHeight: 26, color: C.text },
  seeAll: { alignItems: 'center', gap: 4, minHeight: Tap.min },
  rail: { gap: Spacing.two, paddingHorizontal: Spacing.three - 8, paddingTop: Spacing.two, paddingBottom: Spacing.two },
  badge: { width: 80, alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.one, borderRadius: Radius.tile },
  mark: { width: BADGE, height: BADGE, borderRadius: BADGE / 2 },
  skeleton: { width: BADGE, height: BADGE, borderRadius: BADGE / 2 },
  name: { textAlign: 'center' },
}));
