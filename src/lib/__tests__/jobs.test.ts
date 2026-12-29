import assert from 'node:assert/strict';
import { describe, it, test } from 'node:test';

import type { JobDetail, Product } from '../../api/catalogue';
import { translator } from '../../i18n/translate';
import { isJob, JOB_LOOKS, jobFor, picksOf, sumOf, type JobId } from '../jobs';
import { fold, matched } from '../words';

const part = (id: string, price: number, fitment: Product['fitment']) => ({ id, price, fitment, name: id }) as Product;
const kind = (slug: string, ...products: Product[]): JobDetail['kinds'][number] => ({ slug, name: slug, familySlug: 'filtres', total: products.length, products });

describe('the job a search names', () => {
  it('is found by its word, whole or begun, alone or in a sentence', () => {
    for (const q of ['vidange', 'Vidange', 'vida', 'faire ma vidange', 'révision']) assert.equal(jobFor(q), 'vidange', q);
    for (const q of ['frein', 'FREINS', 'freinage', 'disque de frein']) assert.equal(jobFor(q), 'freins', q);
    assert.equal(jobFor('فرامل'), 'freins');
  });

  it('is not guessed from three letters, a reference or part of another word', () => {
    for (const q of ['', 'fre', 'GDB1330', 'serre', 'huile', 'defreinage']) assert.equal(jobFor(q), null, q);
  });

  it('has a name in every language, and no word names two jobs', () => {
    const seen = new Map<string, string>();
    for (const id of Object.keys(JOB_LOOKS) as JobId[]) {
      for (const locale of ['fr', 'en', 'ar'] as const) assert.ok(translator(locale)(JOB_LOOKS[id].name).length > 3);
      for (const word of JOB_LOOKS[id].words) {
        assert.equal(fold(word), word, `${word} is compared folded`);
        assert.equal(seen.get(word), undefined, `${word} names ${seen.get(word)} and ${id}`);
        seen.set(word, id);
      }
    }
    assert.equal(isJob('vidange'), true);
    assert.equal(isJob('toString'), false);
    assert.equal(isJob(undefined), false);
  });
});

describe('what the list of a job opens on', () => {
  const kinds = [kind('huile', part('a', 40, 'FITS'), part('b', 30, 'UNKNOWN')), kind('air', part('c', 20, 'UNKNOWN')), kind('habitacle')];

  it('ticks the first of a kind only when it is confirmed for the car', () => {
    const picks = picksOf(kinds, {}, {}, new Set());
    assert.deepEqual(picks.map((p) => [p.product?.id ?? null, p.on]), [['a', true], ['c', false], [null, false]]);
    assert.deepEqual(sumOf(picks), { count: 1, total: 40 });
  });

  it('does not tick what is in the basket already', () => {
    assert.deepEqual(picksOf(kinds, {}, {}, new Set(['a'])).map((p) => p.on), [false, false, false]);
  });

  it('keeps what the customer chose and ticked, and never ticks a kind with nothing to offer', () => {
    const picks = picksOf(kinds, { huile: 'b' }, { huile: true, air: true, habitacle: true }, new Set());
    assert.deepEqual(picks.map((p) => [p.product?.id ?? null, p.on]), [['b', true], ['c', true], [null, false]]);
    assert.deepEqual(sumOf(picks), { count: 2, total: 50 });
  });

  it('goes back to the first when the one chosen is no longer sold', () => {
    assert.equal(picksOf(kinds, { huile: 'gone' }, {}, new Set())[0].product?.id, 'a');
  });
});

/** The parts of a name that are pointed out, between brackets. */
const shown = (name: string, query: string) => matched(name, query).map((p) => (p.on ? `[${p.text}]` : p.text)).join('');

test('a result shows the words it was found by', () => {
  assert.equal(shown('Filtre à huile FEBI 26845', 'filtre'), '[Filtre] à huile FEBI 26845');
  assert.equal(shown('Filtre à huile FEBI 26845', 'filtre hui'), '[Filtre] à [hui]le FEBI 26845');
  // A plural meets its singular, and the other way round.
  assert.equal(shown('Filtre à air', 'filtres'), '[Filtre] à air');
  assert.equal(shown('Kit de plaquettes de frein', 'plaquette'), 'Kit de [plaquette]s de frein');
  // Accents on either side, one letter or two.
  assert.equal(shown('Étrier de frein', 'etrier'), '[Étrier] de frein');
  assert.equal(shown('E\u0301trier de frein', 'etr'), '[E\u0301tr]ier de frein');
  // A figure is met inside a word; letters only from its start.
  assert.equal(shown('Plaquettes TRW GDB1330', '1330'), 'Plaquettes TRW GDB[1330]');
  assert.equal(shown('Plaquettes TRW GDB1330', 'gdb 1330'), 'Plaquettes TRW [GDB1330]');
  assert.equal(shown('Embrayage', 'rayage'), 'Embrayage');
  assert.equal(shown('Filtre MANN-FILTER W712/75', 'mann-filter w712'), 'Filtre [MANN]-[FILTER] [W712]/75');
});

test('nothing is pointed out for a word that says nothing, and the name is always whole', () => {
  assert.equal(shown('Démarreur VALEO', 'de'), 'Démarreur VALEO');
  assert.equal(shown('Démarreur VALEO', ''), 'Démarreur VALEO');
  assert.equal(shown('', 'filtre'), '');
  for (const q of ['filtre à huile', '26845', 'مرشح', 'œil', '((', 'é']) {
    assert.equal(matched('Filtre à huile n° 26845 – « œil » / مرشح الزيت', q).map((p) => p.text).join(''), 'Filtre à huile n° 26845 – « œil » / مرشح الزيت');
  }
});
