import { Feather } from '@expo/vector-icons';
import { useCallback } from 'react';
import { View } from 'react-native';

import { jobsApi } from '@/api/catalogue';
import { Arrive } from '@/components/arrive';
import { familyFor, MaxContentWidth, Radius, Spacing, studio } from '@/constants/theme';
import { useComing } from '@/hooks/use-coming';
import { useResource } from '@/hooks/use-resource';
import { themed, useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/provider';
import { isJob, JOB_LOOKS, type JobId } from '@/lib/jobs';
import { useTextScale } from '@/lib/text-size';
import { useGarage } from '@/store/garage';
import { Fold } from './fold';
import { PartImage } from './part-image';
import { PressScale } from './press-scale';
import { Rail } from './rail';
import { Ghost, Skeleton } from './skeleton';
import { Text } from './text';
import { ZoomFrom, ZoomLink } from './zoom';

/**
 * "Que voulez-vous faire ?" — the way in for someone who knows the work and
 * not the parts: an oil change, the brakes. Each opens on everything it
 * takes, for their car (screens/job).
 *
 * A way in and nothing more: no part and no price, because Accueil shows
 * none (the owner, September 28). With a car, how many of its kinds of part
 * the shop has confirmed for it, which is a count and not a promise about
 * the rest. Three cards stand for them until the shop has answered; a shop
 * too old to answer, or without enough parts for a single job, shows no rail.
 */
export function JobRail() {
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const engineId = useGarage((s) => s.active?.engineId);
  const load = useCallback((signal: AbortSignal) => jobsApi.list(engineId, signal), [engineId]);
  const jobs = useResource(load);
  const shown = jobs.status === 'loaded' ? jobs.data.flatMap((job) => (isJob(job.id) ? [{ id: job.id, confirmed: job.kinds.filter((k) => k.confirmed).length }] : [])) : [];
  const waiting = jobs.status === 'loading';
  const come = useComing(!waiting);
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  return (
    <Fold open={waiting || shown.length > 0}>
      <View style={styles.block} testID="job-rail">
        <Text style={[styles.title, { fontFamily: familyFor('heading', rtl), textAlign: rtl ? 'right' : 'left' }]}>{t('job.title')}</Text>
        <Rail contentContainerStyle={[styles.rail, row]}>
          {waiting ? (
            <Ghost leaves style={[styles.ghosts, row]}>
              {[0, 1, 2].map((i) => (
                <GhostCard key={i} />
              ))}
            </Ghost>
          ) : (
            shown.map((job, i) => (
              <Arrive key={job.id} by={come} order={Math.min(i, 4) * 0.6}>
                <JobCard id={job.id} confirmed={job.confirmed} />
              </Arrive>
            ))
          )}
        </Rail>
      </View>
    </Fold>
  );
}

/** A job on its way: as tall as its card, two lines of a name and one under them. */
function GhostCard() {
  const styles = useStyles();
  const { rtl } = useI18n();
  const k = useTextScale();
  const side = { alignSelf: rtl ? ('flex-end' as const) : ('flex-start' as const) };
  return (
    <View style={styles.card}>
      <Skeleton style={styles.ghostStage} />
      <View style={styles.words}>
        <View style={{ height: 38 * k + 3 + 17 * k, gap: 9, paddingTop: 4 }}>
          <Skeleton style={[styles.ghostLine, side, { width: '72%' }]} />
          <Skeleton style={[styles.ghostLine, side, { width: '48%', height: 10 }]} />
        </View>
      </View>
    </View>
  );
}

function JobCard({ id, confirmed }: { id: JobId; confirmed: number }) {
  const { C } = useTheme();
  const styles = useStyles();
  const { t, rtl } = useI18n();
  const engineId = useGarage((s) => s.active?.engineId);
  const look = JOB_LOOKS[id];
  // One confirmed out of several says less than what the job takes.
  const counted = confirmed > 1;
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const said = counted ? t('job.confirmed', { n: confirmed }) : t(look.what);
  return (
    <ZoomLink href={{ pathname: '/travaux/[job]', params: { job: id } }}>
      <PressScale
        accessibilityRole="button"
        accessibilityLabel={`${t(look.name)}, ${said}`}
        // The page is asked for as the finger lands, and is there by the time it lifts.
        onPressIn={() => void jobsApi.get(id, engineId).catch(() => undefined)}
        style={styles.card}
        scaleTo={0.96}
        testID={`job-${id}`}
      >
        <ZoomFrom style={styles.stage}>
          <JobArt id={id} size={86} />
        </ZoomFrom>
        <View style={styles.words}>
          <Text style={[styles.name, align, { fontFamily: familyFor('heading', rtl) }]} numberOfLines={2}>
            {t(look.name)}
          </Text>
          <View style={[styles.line, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            {counted ? <Feather name="check-circle" size={13} color={C.success} style={styles.glyph} /> : null}
            <Text variant="hint" tone={counted ? C.success : C.textMuted} numberOfLines={2} style={styles.shrink}>
              {said}
            </Text>
          </View>
        </View>
      </PressScale>
    </ZoomLink>
  );
}

/** What the job is drawn with: one part, or two standing together, the first a little in front. */
export function JobArt({ id, size }: { id: JobId; size: number }) {
  const { rtl } = useI18n();
  const [front, back] = JOB_LOOKS[id].art as readonly [string, string?];
  if (!back) return <PartImage slug={front} size={size} />;
  const small = Math.round(size * 0.72);
  return (
    <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'flex-end' }}>
      <View style={{ zIndex: 1 }}>
        <PartImage slug={front} size={size} />
      </View>
      <View style={rtl ? { marginRight: -size * 0.24 } : { marginLeft: -size * 0.24 }}>
        <PartImage slug={back} size={small} />
      </View>
    </View>
  );
}

const useStyles = themed(({ C, Elevation }) => ({
  block: { paddingTop: Spacing.four },
  title: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: Spacing.three, fontSize: 20, lineHeight: 26, color: C.text },
  rail: { gap: 12, paddingHorizontal: Spacing.three, paddingTop: Spacing.three, paddingBottom: Spacing.two },
  card: { width: 164, borderRadius: Radius.card, backgroundColor: C.card, padding: Spacing.two, ...Elevation.resting },
  stage: { height: 104, borderRadius: 14, ...studio(C), alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  ghosts: { gap: 12 },
  ghostStage: { height: 104, borderRadius: 14 },
  ghostLine: { height: 13, borderRadius: 6 },
  words: { paddingHorizontal: Spacing.one, paddingTop: 10, paddingBottom: Spacing.one, gap: 3 },
  // Two lines kept for the name, so that the line under it stands level from card to card.
  name: { fontSize: 15, lineHeight: 19, minHeight: 38, color: C.text },
  line: { alignItems: 'flex-start', gap: 5 },
  glyph: { marginTop: 2 },
  shrink: { flexShrink: 1 },
}));
