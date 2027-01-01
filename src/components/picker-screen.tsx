import { Feather } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';

import type { Resource } from '@/hooks/use-resource';
import { Trail, type TrailStep } from '@/components/ui/chip';
import { FilterField } from '@/components/ui/filter-field';
import { ListRow, ROW_MARK } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { Skeleton } from '@/components/ui/skeleton';
import { StageDock, StageHead } from '@/components/ui/stage-head';
import { Empty, Failed } from '@/components/ui/states';
import { Text } from '@/components/ui/text';
import { Tile } from '@/components/ui/tile';
import { Border, familyFor, Radius, Spacing, Tap } from '@/constants/theme';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { fold } from '@/lib/words';

/**
 * One step of the garage picker: make, then model, then engine.
 *
 * All three screens are this component with a different loader and a
 * different row. Writing it once is not only less code — it is the only way
 * the three steps agree about the things that are easy to get subtly
 * different: when the filter box appears, what an empty list says, what a
 * failed request says, and how the steps read.
 *
 * `layout` chooses between a list and a grid of tiles. The first two steps
 * are lists because a make is picked from ten or forty and scanned down a
 * column; the motorisation is a grid because it is the last choice, there
 * are rarely more than four, and they are compared against each other rather
 * than searched for.
 *
 * It is one scroll, whatever it opens on: the steps and the search box go up
 * with the list, and do not hold a third of the screen while it is read.
 */

export type PickerItem = {
  key: string;
  title: string;
  /** What the shop knows about it, on one line; null renders nothing. */
  detail: string | null;
  /** Grid only: under the detail, apart from it. */
  note?: string | null;
  /** What the filter box matches against — the name, plus anything else useful. */
  haystack: string;
  /** Grid only: draws the accent outline and a check. */
  marked?: boolean;
  /** List only: a mark before the title (a make's logo). */
  leading?: ReactElement;
  /** Where it leads — or, for the last choice, what it does. */
  href?: Href;
  onPress?: () => void;
};

/**
 * Above this many rows, the list gets a filter box.
 *
 * Twelve is about a screen and a half on a phone. Below it, scrolling is
 * faster than typing and the box is just a control in the way.
 */
const FILTER_THRESHOLD = 12;

export function PickerScreen<T>({
  trail,
  heading,
  stage,
  lead,
  layout = 'list',
  resource,
  toItems,
  emptyTitle,
  emptyBody,
  header,
  notice,
  filterPlaceholder,
  alwaysFilter = false,
  car = '',
}: {
  /** Marque → Modèle → Motorisation, with what has been chosen so far. */
  trail: TrailStep[];
  /** What is asked. */
  heading: string;
  /**
   * What has been chosen already, as the head every page of the app has
   * (ui/stage-head): its name, its maker's mark in the light — the one that
   * was tapped, grown — and under them what is asked and how far along it is.
   */
  stage?: { title: string; mark: (size: number) => ReactNode; onBack: () => void };
  /**
   * Above everything, the step included — the makes screen's VIN card, the
   * first way in for a customer who does not know their car. It steps aside
   * while a name is typed.
   */
  lead?: ReactNode;
  layout?: 'list' | 'grid';
  resource: Resource<T[]>;
  toItems: (data: T[]) => PickerItem[];
  emptyTitle: string;
  emptyBody?: string | null;
  /**
   * Shortcuts above the list — on the first step, the cars already in the
   * garage and the makes with the most parts. Hidden while the customer is
   * filtering: they have said what they are looking for.
   */
  header?: ReactNode;
  /** One line of context from where the customer came, e.g. "VIN reconnu : BMW". */
  notice?: string | null;
  filterPlaceholder?: string;
  /** Show the search box however short the list — the makes screen leads with it. */
  alwaysFilter?: boolean;
  /** The car as far as it is known, for whoever does not find it here and writes to the shop. */
  car?: string;
}) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const [filter, setFilter] = useState('');
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => y.set(e.contentOffset.y));
  const [headHeight, setHeadHeight] = useState(240);

  const items = useMemo(() => (resource.status === 'loaded' ? toItems(resource.data) : []), [resource, toItems]);
  const needle = fold(filter);
  const shown = useMemo(() => (needle ? items.filter((item) => fold(item.haystack).includes(needle)) : items), [items, needle]);
  const grid = layout === 'grid';
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const filtering = items.length > 0 && (alwaysFilter || items.length >= FILTER_THRESHOLD);

  const top = (
    <View>
      {stage ? (
        <View style={styles.bleed}>
          <StageHead small title={stage.title} line={heading} art={stage.mark} foot={<Trail steps={trail} />} y={y} onBack={stage.onBack} onHeight={setHeadHeight} />
          <View style={styles.sheet} />
        </View>
      ) : (
        <>
          {lead && !needle ? <View style={styles.lead}>{lead}</View> : null}
          <View style={styles.head}>
            <Trail steps={trail} />
            <Text variant="screenTitle" style={styles.heading}>
              {heading}
            </Text>
          </View>
        </>
      )}
      {notice ? (
        <View style={styles.notice}>
          <Text variant="hint" tone={C.success} style={align}>
            {notice}
          </Text>
        </View>
      ) : null}
      {filtering ? <FilterField value={filter} onChange={setFilter} placeholder={filterPlaceholder ?? t('picker.filter')} /> : null}
      {header && !needle && items.length > 0 ? <View style={styles.header}>{header}</View> : null}
    </View>
  );

  return (
    <Screen edges={['left', 'right', 'bottom']} style={styles.wide}>
      <Animated.FlatList
        // Remounting the list when the layout changes is deliberate: FlatList
        // caches item heights, and switching column count on a live list
        // leaves it measuring a grid with a list's geometry.
        key={layout}
        data={shown}
        keyExtractor={(item) => item.key}
        onScroll={onScroll}
        scrollEventThrottle={16}
        // A picker list is short (makes, models, engines — tens, not
        // thousands) and every row must be reachable. FlatList renders 10
        // rows first and relies on scroll events for the rest; on a web
        // layout where the list does not scroll on its own, row 11 never
        // appeared ("Volkswagen is missing"). Render them all.
        initialNumToRender={Math.max(10, shown.length)}
        numColumns={grid ? 2 : 1}
        columnWrapperStyle={grid ? styles.gridRow : undefined}
        ItemSeparatorComponent={grid ? Gap : undefined}
        renderItem={({ item, index }) =>
          grid ? (
            <Tile title={item.title} detail={item.detail} note={item.note} marked={item.marked} onPress={item.onPress ?? (() => undefined)} />
          ) : (
            <ListRow leading={item.leading} title={item.title} detail={item.detail} href={item.href} onPress={item.onPress} first={index === 0} last={index === shown.length - 1} />
          )
        }
        ListHeaderComponent={top}
        ListEmptyComponent={
          resource.status === 'loading' ? (
            <Coming grid={grid} marks={Boolean(lead)} />
          ) : resource.status === 'failed' ? (
            <Failed failure={resource.failure} onRetry={resource.retry} />
          ) : items.length === 0 ? (
            // The shop has no rows for this step at all. A different sentence
            // from "your filter matched nothing", and it is not the customer's
            // fault, so it says what is missing rather than asking them to try
            // something.
            <Empty title={emptyTitle} body={emptyBody} />
          ) : (
            <Empty title={t('picker.noMatch', { q: filter })} body={t('picker.noMatchHint')} />
          )
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
      />
      <NotListed car={car} />
      {stage ? <StageDock title={stage.title} y={y} height={headHeight} onBack={stage.onBack} /> : null}
    </Screen>
  );
}

/**
 * Where the picker admits what it does not have, and what to do about it: a
 * message to the shop with the car already begun in it.
 *
 * Pinned to the foot of the screen rather than after the last row: on the
 * engine grid — two tiles and then nothing — it was stranded in the middle of
 * an empty screen looking like a failed load. It used to say "écrivez-nous"
 * with nowhere to write.
 */
function NotListed({ car }: { car: string }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('picker.notListed')} ${t('picker.writeUs')}`}
      onPress={() => router.push({ pathname: '/demande', params: { text: t('picker.notListedText', { car }) } })}
      style={({ pressed }) => [styles.foot, { flexDirection: rtl ? 'row-reverse' : 'row' }, pressed && styles.footPressed]}
      testID="picker-not-listed"
    >
      <Text variant="hint" tone={C.textMuted} style={[styles.footText, { textAlign: rtl ? 'right' : 'left' }]}>
        {t('picker.notListed')}
      </Text>
      <Text variant="hint" tone={C.text} style={{ fontFamily: familyFor('bodySemi', rtl) }}>
        {t('picker.writeUs')}
      </Text>
      <Feather name={rtl ? 'arrow-left' : 'arrow-right'} size={15} color={C.text} />
    </Pressable>
  );
}

/** What is on its way, in the shape it will have. */
function Coming({ grid, marks }: { grid: boolean; marks: boolean }) {
  const styles = useStyles();
  const { rtl } = useI18n();
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  if (grid) {
    return (
      <View style={[styles.gridRow, row]}>
        {[0, 1].map((i) => (
          <View key={i} style={[styles.coming, styles.comingTile]}>
            <Skeleton style={{ width: '60%', height: 15 }} />
            <Skeleton style={{ width: '80%', height: 11 }} />
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={styles.coming}>
      {[0.46, 0.34, 0.52, 0.4, 0.3].map((share, i) => (
        <View key={i} style={[styles.comingRow, row, i > 0 && styles.ruled]}>
          {marks ? <Skeleton style={styles.comingMark} /> : null}
          <View style={[styles.comingWords, { alignItems: rtl ? 'flex-end' : 'flex-start' }]}>
            <Skeleton style={{ width: `${share * 100}%`, height: 14 }} />
            <Skeleton style={{ width: '24%', height: 10 }} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Air between tiles. */
function Gap() {
  const styles = useStyles();
  return <View style={styles.gap} />;
}

const useStyles = themed(({ C }) => ({
  // The list runs edge to edge and pads what is in it: the head, and the rails, go to the edge of the screen.
  wide: { paddingHorizontal: 0 },
  bleed: { marginHorizontal: -Spacing.three },
  sheet: {
    height: Radius.sheet,
    marginTop: -Radius.sheet,
    backgroundColor: C.background,
    borderTopLeftRadius: Radius.sheet,
    borderTopRightRadius: Radius.sheet,
  },
  head: { paddingTop: Spacing.two, paddingBottom: Spacing.three, gap: Spacing.one },
  heading: { paddingTop: Spacing.two },
  notice: { marginBottom: Spacing.three, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, borderRadius: 12, backgroundColor: C.successSurface },
  header: { gap: Spacing.four, paddingBottom: Spacing.four },
  lead: { paddingTop: Spacing.three, paddingBottom: Spacing.two },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.six },
  gap: { height: Spacing.two },
  gridRow: { gap: Spacing.two },
  foot: { alignItems: 'center', gap: 6, minHeight: Tap.min + 4, marginHorizontal: Spacing.three, borderTopWidth: Border.hairline, borderTopColor: C.border },
  footPressed: { opacity: 0.6 },
  footText: { flex: 1 },
  coming: { borderRadius: Radius.card, backgroundColor: C.card },
  comingTile: { flex: 1, minHeight: 104, padding: Spacing.three, gap: 10 },
  comingRow: { minHeight: 60, alignItems: 'center', gap: Spacing.three, paddingHorizontal: Spacing.three },
  comingMark: { width: ROW_MARK, height: ROW_MARK, borderRadius: ROW_MARK / 2 },
  comingWords: { flex: 1, gap: 8 },
  ruled: { borderTopWidth: Border.hairline, borderTopColor: C.border },
}));
