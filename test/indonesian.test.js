import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { LANGS, langOf, inheritSettings } from '../src/core/langs.js';
import { defaultStore } from '../src/core/store-migrate.js';
import { checkAnswer } from '../src/core/matching.js';
import { mergeGroups, pickDistractors, pickWordDistractors, sameMeaning } from '../src/core/groups.js';
import { buildPacks, validate } from '../src/core/crossword.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const catalog = JSON.parse(read('data/catalog-id.json')), groups = catalog.groups.map(g => JSON.parse(read(g.file)));
const words = mergeGroups(groups, groups.map(g => g.id));

test('languages: own store keys, English keeps the original one, unknown code falls back to English', () => {
  assert.equal(LANGS.en.storeKey, 'lexicon.store');
  assert.equal(new Set(Object.values(LANGS).map(l => l.storeKey)).size, Object.keys(LANGS).length);
  assert.equal(langOf('id'), 'id'); assert.equal(langOf(null), 'en'); assert.equal(langOf('toString'), 'en');
  for (const v of ['id-ID', 'id_ID', 'in-ID', 'id']) assert.ok(LANGS.id.voice.test(v), v);
  assert.ok(!LANGS.id.voice.test('it-IT'));
});

test('a new language inherits habits, never progress, streak or the English voice', () => {
  const en = defaultStore(); en.settings.dailyNew = 20; en.settings.dark = 'dark'; en.settings.voiceURI = 'Samantha'; en.progress.ledge = { lvl: 5 }; en.stats.dayStreak = 40;
  const s = inheritSettings(defaultStore(), en);
  assert.equal(s.settings.dailyNew, 20); assert.equal(s.settings.dark, 'dark'); assert.equal(s.settings.voiceURI, '');
  assert.deepEqual(s.progress, {}); assert.equal(s.stats.dayStreak, 0);
  assert.deepEqual(inheritSettings(defaultStore(), null), defaultStore());
});

test('typed answers: accepted forms count, English spelling folding is off', () => {
  const o = { alt: ['membeli'], fold: false };
  assert.deepEqual(checkAnswer('Membeli', 'beli', o), { ok: true, typo: false });
  assert.equal(checkAnswer('hati hati', 'hati-hati', { fold: false }).ok, true);
  assert.equal(checkAnswer('menjual', 'beli', o).ok, false);
  assert.equal(checkAnswer('colour', 'color').ok, true);              // English unchanged
  assert.equal(checkAnswer('colour', 'color', { fold: false }).ok, false);
});

test('the list: 1000 unique words, each with a meaning and a translated phrase containing it', () => {
  assert.equal(words.length, 1000);
  assert.equal(catalog.groups.reduce((a, g) => a + g.count, 0), 1000);
  const sw = read('sw.js');
  for (const f of ['data/catalog-id.json', ...catalog.groups.map(g => g.file)]) assert.ok(sw.includes(f), f + ' is not cached for offline');
  for (const w of words) {
    assert.ok(w.ru.length && w.ex[0].ru, w.w);
    assert.equal(w.ex[0].t.match(/\[(.+?)\]/)[1].toLowerCase(), w.w.toLowerCase());
  }
});

test('every card has four options and exactly one right answer, even with a single group enabled', () => {
  for (const set of [words, ...groups.map(g => mergeGroups(groups, [g.id]))]) for (const w of set) {
    const d = pickDistractors(w, set), v = pickWordDistractors(w, set);
    assert.equal(d.length, 3, w.w); assert.equal(v.length, 3, w.w);
    for (const x of v) assert.ok(!sameMeaning(w, set.find(o => o.w === x)), `${w.w} vs ${x}`);
  }
});

test('short synonyms are never offered against each other', () => {
  const by = (x) => words.find(w => w.w === x);
  assert.ok(sameMeaning(by('saya'), by('aku'))); assert.ok(sameMeaning(by('tidak'), by('nggak')));
  assert.ok(sameMeaning(by('untuk'), by('buat'))); assert.ok(!sameMeaning(by('nasi'), by('kopi')));
});

test('"что?" and "как?" never stand on one card: apa, siapa and bagaimana all can be "как" in Russian', () => {
  const by = (x) => words.find(w => w.w === x), how = by('bagaimana');
  for (const x of ['apa', 'siapa']) {
    assert.ok(sameMeaning(by(x), how), x);
    for (let i = 0; i < 200; i++) {
      assert.ok(!pickDistractors(by(x), words).includes(how.ru[0])); assert.ok(!pickDistractors(how, words).includes(by(x).ru[0]));
      assert.ok(!pickWordDistractors(by(x), words).includes('bagaimana')); assert.ok(!pickWordDistractors(how, words).includes(x));
    }
  }
});

test('crosswords build from Indonesian groups', () => {
  for (const g of groups) { const p = buildPacks(g.words, { groupId: g.id }); assert.ok(p.length >= 15, `${g.id}: ${p.length}`); for (const x of p) assert.deepEqual(validate(x), []); }
});
