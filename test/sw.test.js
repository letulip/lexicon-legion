import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// sw.js shares CacheStorage with the owner's other PWAs on the letulip.github.io origin.
// Caches of those neighbours that sit there next to ours:
const NEIGHBOURS = ['ait-v0.1.0', 'physiognomy-v1.1.0', 'tensetitans-v1.8.26'];

// Runs sw.js against a fake CacheStorage holding names(CACHE), fires 'activate'
// and returns the current cache name plus the caches left afterwards.
async function activateWith(names) {
  let stored = new Set();
  const listeners = {};
  const context = vm.createContext({
    self: {
      addEventListener: (type, fn) => { listeners[type] = fn; },
      clients: { claim: async () => {} },
    },
    caches: {
      keys: async () => [...stored],
      delete: async (name) => stored.delete(name),
    },
  });
  vm.runInContext(readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), context);
  const cache = vm.runInContext('CACHE', context);
  stored = new Set(names(cache));
  let activated;
  listeners.activate({ waitUntil: (promise) => { activated = promise; } });
  await activated;
  return { cache, left: [...stored].sort() };
}

test('sw activate: deletes our own old caches, leaves the neighbours on the origin alone', async () => {
  const { cache, left } = await activateWith((current) => [current, 'lexicon-legion-v0.1.0', 'lexicon-legion-v0.3.0', ...NEIGHBOURS]);
  assert.deepEqual(left, [cache, ...NEIGHBOURS].sort());
});

test('sw: the cache name carries the app prefix that activate cleans by', async () => {
  const { cache } = await activateWith(() => []);
  assert.match(cache, /^lexicon-legion-v\d+\.\d+\.\d+$/);
});
