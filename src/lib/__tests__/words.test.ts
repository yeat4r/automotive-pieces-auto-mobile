import assert from 'node:assert/strict';
import { test } from 'node:test';

import { typeset } from '../../i18n/typeset';
import { translator } from '../../i18n/translate';
import { clipName, fitName, fitWord } from '../fit-word';

test('a long word is set smaller rather than broken, and never under 10', () => {
  assert.equal(fitWord('Filtres', 85).fontSize, 12);
  const long = fitWord('Refroidissement moteur', 85);
  assert.ok(long.fontSize < 12 && long.fontSize >= 10, String(long.fontSize));
  assert.equal(fitWord('Refroidissement', 20).fontSize, 10);
});

test('a name that fits on two lines is left as the shop wrote it', () => {
  for (const name of ['Filtres', 'Capteurs et sondes', 'Démarrage électrique', 'Direction et Trains roulants']) assert.equal(clipName(name, 110), name);
});

test('a name too long stops after a whole thing, never on a word that announces another', () => {
  assert.equal(clipName('Courroie, tendeur et chaine', 84), 'Courroie, tendeur…');
  assert.equal(clipName('Joints de culasse et pochettes de rodage', 84), 'Joints de culasse…');
  // One word wider than its room is the text view's to set: there is nothing to cut it at.
  assert.equal(clipName('Refroidissement', 40), 'Refroidissement');
});

test('a name is set a little smaller before it is cut', () => {
  const steering = fitName('Direction et Trains roulants', 85);
  assert.equal(steering.text, 'Direction et Trains roulants');
  assert.ok(steering.style.fontSize < 12 && steering.style.fontSize >= 10.5, String(steering.style.fontSize));
  assert.deepEqual(fitName('Filtres', 85), { text: 'Filtres', style: { fontSize: 12, letterSpacing: 0 } });
  // Too long at any size: cut, at the size its longest word asks for.
  assert.equal(fitName('Courroie, tendeur et chaine', 85).text, 'Courroie, tendeur…');
  assert.equal(fitName('Courroie, tendeur et chaine', 85).style.fontSize, 12);
});

test('French punctuation never starts a line, and a figure keeps its unit', () => {
  assert.equal(typeset('Quelle est la marque ?', 'fr'), 'Quelle est la marque\u00a0?');
  assert.equal(typeset('Résultats pour « {q} » :', 'fr'), 'Résultats pour «\u00a0{q}\u00a0»\u00a0:');
  assert.equal(typeset('Vidange dans environ {km} km', 'fr'), 'Vidange dans environ {km}\u00a0km');
  // A word that only begins like a unit is not one.
  assert.equal(typeset('Les 3 choses', 'fr'), 'Les 3 choses');
});

test('English and Arabic have no such spaces, and keep their strings as written', () => {
  assert.equal(typeset('Which make is it ?', 'en'), 'Which make is it ?');
  assert.equal(typeset('ما هي العلامة ؟', 'ar'), 'ما هي العلامة ؟');
});

test('every string the app shows in French is set this way, plurals included', () => {
  const t = translator('fr');
  assert.equal(t('look.whichMake'), 'Quelle est la marque\u00a0?');
  assert.equal(t('car.due.inspection', { days: 1 }), 'Contrôle technique dans 1\u00a0jour');
  assert.equal(t('car.due.inspection', { days: 23 }), 'Contrôle technique dans 23\u00a0jours');
});
