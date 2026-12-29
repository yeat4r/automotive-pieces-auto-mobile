import type { JobDetail, Product } from '@/api/catalogue';
import type { DictKey } from '@/i18n/dictionaries';
import { fold } from '@/lib/words';

/**
 * What each job is called and drawn with. Which parts it takes is the shop's
 * (the website's lib/jobs); a job the shop adds before the app has words for
 * it is left out until it has.
 */
type Look = {
  name: DictKey;
  /** The parts in a word or two, for its card. */
  what: DictKey;
  /** The families it is drawn with: one picture, or two standing together. */
  art: readonly [string] | readonly [string, string];
  /** What a customer types when they mean it, folded (see `fold`). */
  words: readonly string[];
};

export const JOB_LOOKS = {
  vidange: { name: 'job.vidange', what: 'job.vidange.what', art: ['lubrifiant', 'filtres'], words: ['vidange', 'revision', 'oil change', 'تغيير الزيت'] },
  freins: { name: 'job.freins', what: 'job.freins.what', art: ['freinage'], words: ['frein', 'freins', 'freinage', 'brake', 'brakes', 'فرامل'] },
  distribution: { name: 'job.distribution', what: 'job.distribution.what', art: ['courroie-tendeur-et-chaine'], words: ['distribution', 'courroie de distribution', 'timing', 'التوقيت'] },
  demarrage: { name: 'job.demarrage', what: 'job.demarrage.what', art: ['demarrage-electrique'], words: ['demarrage', 'demarre pas', 'starting', 'بدء التشغيل'] },
  amortisseurs: { name: 'job.amortisseurs', what: 'job.amortisseurs.what', art: ['suspension'], words: ['amortisseur', 'amortisseurs', 'shock', 'ماص الصدمات'] },
  embrayage: { name: 'job.embrayage', what: 'job.embrayage.what', art: ['embrayage'], words: ['embrayage', 'clutch', 'دبرياج'] },
  refroidissement: { name: 'job.refroidissement', what: 'job.refroidissement.what', art: ['refroidissement-moteur'], words: ['refroidissement', 'surchauffe', 'cooling', 'تبريد'] },
} as const satisfies Record<string, Look>;

export type JobId = keyof typeof JOB_LOOKS;
export const isJob = (id: string | undefined): id is JobId => id !== undefined && Object.hasOwn(JOB_LOOKS, id);

/**
 * The job a search names, if it names one: "vidange", "faire ma vidange",
 * "frein". From the start of a word and not from three letters in the middle
 * of one, so that "serre" is not a brake and a reference is never a job.
 */
export function jobFor(query: string): JobId | null {
  const q = fold(query);
  if (q.length < 4) return null;
  for (const id of Object.keys(JOB_LOOKS) as JobId[]) {
    if (JOB_LOOKS[id].words.some((w) => w.startsWith(q) || q === w || ` ${q} `.includes(` ${w} `))) return id;
  }
  return null;
}

type Kind = JobDetail['kinds'][number];

/** What the page starts from for one kind: the best the shop offers, and whether it is ticked. */
export type Pick = { kind: Kind; product: Product | null; on: boolean };

/**
 * The list as the customer has it: their own choices, over what the page
 * opens with.
 *
 * What it opens with is ticked only when the shop confirmed it for this car
 * and it is not already in the basket. A part "à vérifier" is offered and
 * left for them to tick: one button that puts four parts in a basket must
 * not put a guess among them.
 */
export function picksOf(kinds: Kind[], chosen: Record<string, string>, ticked: Record<string, boolean>, inBasket: ReadonlySet<string>): Pick[] {
  return kinds.map((kind) => {
    const product = kind.products.find((p) => p.id === chosen[kind.slug]) ?? kind.products[0] ?? null;
    const on = product !== null && (ticked[kind.slug] ?? (product.fitment === 'FITS' && !inBasket.has(product.id)));
    return { kind, product, on };
  });
}

/** What the ticked ones come to. The basket is priced by the shop; this is the sum of the prices on the page. */
export function sumOf(picks: Pick[]): { count: number; total: number } {
  const on = picks.flatMap((p) => (p.on && p.product ? [p.product] : []));
  return { count: on.length, total: on.reduce((sum, p) => sum + p.price, 0) };
}
