import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { productsApi, type Family } from '@/api/catalogue';
import { searchApi } from '@/api/search';
import { FamilyName } from '@/components/ui/family-name';
import { Group } from '@/components/ui/group';
import { PartImage } from '@/components/ui/part-image';
import { Pill } from '@/components/ui/pill';
import { PressScale } from '@/components/ui/press-scale';
import { Rail } from '@/components/ui/rail';
import { RecentParts } from '@/components/ui/recent-parts';
import { Text } from '@/components/ui/text';
import { ZoomFrom, ZoomLink } from '@/components/ui/zoom';
import { familyFor, IconSize, MaxContentWidth, Radius, Spacing, Tap } from '@/constants/theme';
import { useResource } from '@/hooks/use-resource';
import { useTabBarSpace } from '@/hooks/use-tab-bar-space';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { useGarage } from '@/store/garage';
import { useRecentSearches } from '@/store/recent-searches';

/**
 * The search before a word is typed: what this customer looked for, what
 * others found, the parts they opened, and the families.
 *
 * Inside a family, its own shelves come first: most of the time one of them
 * is the word that was about to be typed.
 */
export function SearchIdle({ reference, family, families, onSearch }: { reference: boolean; family: { slug: string; name: string } | null; families: Family[]; onSearch: (q: string) => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const tabBarSpace = useTabBarSpace();
  const recents = useRecentSearches();
  const engineId = useGarage((s) => s.active?.engineId);
  const loadPopular = useCallback((signal: AbortSignal) => searchApi.popular(signal), []);
  const popular = useResource(loadPopular);
  const others = popular.status === 'loaded' ? popular.data.filter((q) => !recents.queries.includes(q)) : [];
  const shelves = family ? (families.find((f) => f.slug === family.slug)?.subcategories ?? []) : [];

  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const heading = [styles.title, align, { fontFamily: familyFor('heading', rtl) }];
  // What a family's name has beside its disc, two across.
  const room = (Math.min(width, MaxContentWidth) - Spacing.three * 2 - Spacing.two) / 2 - 72;

  const tip = (
    <View style={[styles.block, row, styles.tip]}>
      <Feather name={reference ? 'hash' : 'info'} size={IconSize.medium} color={C.textMuted} />
      <Text variant="hint" style={styles.flex}>
        {t('search.tip')}
      </Text>
    </View>
  );

  return (
    <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={[styles.column, { paddingBottom: tabBarSpace + Spacing.two }]}>
      {/* Where to read a reference comes first for whoever has one in hand. */}
      {reference ? tip : null}

      {shelves.length && family ? (
        <View style={styles.block}>
          <Group inset={Spacing.three + SHELF + 12}>
            {shelves.map((c) => (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/famille/[family]', params: { family: family.slug, familyName: family.name, subcategory: c.slug } })}
                style={({ pressed }) => [row, styles.shelf, pressed && { backgroundColor: C.surfacePressed }]}
              >
                <View style={styles.shelfArt}>
                  <PartImage slug={family.slug} imageUrl={c.imageUrl} size={c.imageUrl ? SHELF : 30} fit="cover" />
                </View>
                <Text variant="rowTitle" style={[styles.flex, align]}>
                  {c.name}
                </Text>
                <Feather name={rtl ? 'chevron-left' : 'chevron-right'} size={IconSize.large} color={C.textMuted} />
              </Pressable>
            ))}
          </Group>
        </View>
      ) : null}

      {recents.queries.length ? (
        <View>
          <View style={[styles.block, row, styles.head]}>
            <Text style={[heading, styles.flex]}>{t('look.recents')}</Text>
            <Pressable accessibilityRole="button" onPress={recents.clear} hitSlop={8} style={({ pressed }) => [styles.erase, pressed && { opacity: 0.6 }]}>
              <Text variant="hint">{t('search.clearRecent')}</Text>
            </Pressable>
          </View>
          <Rail keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.pills, row]}>
            {recents.queries.map((q) => (
              <Pill key={q} label={q} icon="clock" hint={t('search.removeRecent', { q })} onPress={() => onSearch(q)} onLongPress={() => recents.remove(q)} />
            ))}
          </Rail>
        </View>
      ) : null}

      {others.length ? (
        <View>
          <Text style={[styles.block, heading]}>{t('search.popular')}</Text>
          <Rail keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.pills, row]}>
            {others.map((q) => (
              <Pill key={q} label={q} icon="trending-up" onPress={() => onSearch(q)} />
            ))}
          </Rail>
        </View>
      ) : null}

      <RecentParts />

      {families.length && !family ? (
        <View style={styles.block}>
          <Text style={heading}>{t('search.scopeFamilies')}</Text>
          <View style={[row, styles.grid]}>
            {families.map((f) => (
              <ZoomLink key={f.id} href={{ pathname: '/famille/[family]', params: { family: f.slug, familyName: f.name } }}>
                <PressScale
                  accessibilityRole="button"
                  accessibilityLabel={f.name}
                  onPressIn={() => productsApi.prefetchFamily(f.slug, engineId)}
                  style={[row, styles.family]}
                  pressedStyle={{ backgroundColor: C.surfacePressed }}
                  scaleTo={0.97}
                >
                  <ZoomFrom style={styles.disc}>
                    <PartImage slug={f.slug} imageUrl={f.imageUrl} size={f.imageUrl ? 40 : 34} fit="cover" />
                  </ZoomFrom>
                  <FamilyName name={f.name} room={room} base={13} style={[styles.familyName, align, { fontFamily: familyFor('bodyMedium', rtl) }]} />
                </PressScale>
              </ZoomLink>
            ))}
          </View>
        </View>
      ) : null}

      {reference ? null : tip}
    </ScrollView>
  );
}

const SHELF = 40;

const useStyles = themed(({ C, Elevation }) => ({
  column: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingTop: Spacing.two, gap: Spacing.four },
  block: { marginHorizontal: Spacing.three },
  flex: { flex: 1 },
  head: { alignItems: 'center', gap: Spacing.two },
  title: { fontSize: 17, lineHeight: 23, color: C.text },
  erase: { minHeight: Tap.min, justifyContent: 'center' },
  pills: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  grid: { flexWrap: 'wrap', gap: Spacing.two, paddingTop: Spacing.three },
  family: { flexGrow: 1, flexBasis: '46%', alignItems: 'center', gap: 10, minHeight: 60, paddingVertical: Spacing.two, paddingHorizontal: 10, borderRadius: Radius.tile, backgroundColor: C.card, ...Elevation.resting },
  disc: { width: 40, height: 40, borderRadius: 20, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface },
  familyName: { flex: 1, minWidth: 0, lineHeight: 17 },
  shelf: { alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  shelfArt: { width: SHELF, height: SHELF, borderRadius: SHELF / 2, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  tip: { gap: Spacing.two, alignItems: 'flex-start', padding: Spacing.three, borderRadius: Radius.tile, backgroundColor: C.card, ...Elevation.resting },
}));
