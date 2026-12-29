// Languages of the app. Each has its own catalog and its own progress store: they never touch each other.
// The English store keeps its original key, so progress made before languages existed stays where it was.
export const LANGS = {
  en: { name: 'English', flag: '🇬🇧', catalog: 'data/catalog.json', storeKey: 'lexicon.store', fold: true, tts: null, voice: /^en/i },
  // Android names Indonesian voices with either code: id-ID or the old in-ID
  id: { name: 'Indonesia', flag: '🇮🇩', catalog: 'data/catalog-id.json', storeKey: 'lexicon.store.id', fold: false, tts: 'id-ID', voice: /^(id|in)([-_]|$)/i },
};
export const LANG_KEY = 'lexicon.lang';
export const langOf = (code) => Object.hasOwn(LANGS, code) ? code : 'en';

// The first launch of another language takes over the habits (portion sizes, theme, sound), not the progress or the voice.
const SHARED = ['dailyNew', 'learnBatch', 'reviewSize', 'rate', 'sound', 'dark', 'xwKeyboard'];
export function inheritSettings(fresh, from) {
  const s = from && from.settings;
  if (s) for (const k of SHARED) if (k in s) fresh.settings[k] = s[k];
  return fresh;
}
