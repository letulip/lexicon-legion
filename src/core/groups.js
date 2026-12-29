// Word groups: merging enabled groups into one word list, distractors. Pure (fetch lives in app.js).
export function mergeGroups(groups, enabledIds, custom = {}) {
  const byId = new Map();
  for (const g of groups) {
    if (!enabledIds.includes(g.id)) continue;
    for (const w of g.words) {
      const prev = byId.get(w.id);
      if (prev) { prev.groups.push(g.id); continue; }
      byId.set(w.id, { ...w, groups: [g.id] });
    }
  }
  for (const id in custom) if (!byId.has(id)) byId.set(id, { ...custom[id], id, groups: ['custom'] });
  return [...byId.values()];
}

const bare = (ru) => ru.toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[?!…]/g, ' ');   // "я (вежливо)" -> "я"
const stems = (ru) => bare(ru).replace(/[^а-яё ]/g, ' ').split(/\s+/).filter(x => x.length > 3).map(x => x.slice(0, 5));
const pieces = (ru) => bare(ru).split(',').map(x => x.trim()).filter(Boolean);
// Two words that could both answer the same card: a shared stem or a shared whole meaning (short ones like
// «я», «нет» have no stem), or one is an accepted form of the other.
export function sameMeaning(a, b) {
  const keys = (w) => new Set([...w.ru.flatMap(stems), ...w.ru.flatMap(pieces)]);
  const ka = keys(a);
  return [...keys(b)].some(k => ka.has(k)) || (a.alt || []).includes(b.w) || (b.alt || []).includes(a.w);
}
// Same part of speech first; small classes (prepositions, particles) are topped up from the rest.
function candidates(word, all, n) {
  const ok = all.filter(o => o.id !== word.id && !sameMeaning(word, o)), same = ok.filter(o => o.pos === word.pos);
  return same.length >= n ? same : [...same, ...ok.filter(o => o.pos !== word.pos)];
}
function draw(pool, field, taken, n, rnd) {
  const out = [], used = new Set([taken]);
  let guard = 0;
  while (out.length < n && pool.length && guard++ < 200) {
    const v = field(pool[Math.floor(rnd() * pool.length)]);
    if (!used.has(v)) { used.add(v); out.push(v); }
  }
  return out;
}

// Three meaning-distractors for a word.
export function pickDistractors(word, all, n = 3, rnd = Math.random) {
  return draw(candidates(word, all, n), o => o.ru[0], word.ru[0], n, rnd);
}

// Three word-distractors (reverse mode): similar length preferred.
export function pickWordDistractors(word, all, n = 3, rnd = Math.random) {
  const len = (o) => Math.abs(o.w.length - word.w.length), pool = candidates(word, all, n).sort((a, b) => len(a) - len(b));
  return draw(pool.slice(0, Math.max(12, n * 4)), o => o.w, word.w, n, rnd);
}

export function shuffle(a, rnd = Math.random) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
