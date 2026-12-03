import { describe, expect, it } from 'vitest';
import { seed, type Db } from './db';
import { DB_KEY, SESSION_KEY, loadCampusDb } from './persist';

function memory(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => { map.set(key, value); },
    raw: map,
  };
}

describe('demo snapshot storage', () => {
  it('keeps using the current key when it holds a valid snapshot', () => {
    const saved = { ...seed(), seq: 42 };
    const store = memory({ [DB_KEY]: JSON.stringify(saved), 'kart-web-db-v4': JSON.stringify({ ...seed(), seq: 1 }) });
    expect(loadCampusDb(store)?.seq).toBe(42);
  });

  it('migrates a v4 snapshot instead of reseeding a returning demo user', () => {
    const legacy: Db = { ...seed(), seq: 7 };
    legacy.orders = [];
    legacy.listings = [];
    const store = memory({ 'kart-web-db-v4': JSON.stringify(legacy) });
    const loaded = loadCampusDb(store)!;
    expect(loaded.seq).toBe(7);
    expect(loaded.users.length).toBe(legacy.users.length);
    // Saved under the new key so the next load does not need the fallback.
    expect(JSON.parse(store.raw.get(DB_KEY)!).seq).toBe(7);
  });

  it('backfills fields added after the legacy snapshot', () => {
    const legacy = seed() as Partial<Db>;
    delete legacy.fees;
    delete legacy.priorityWeights;
    const store = memory({ 'kart-web-db-v4': JSON.stringify(legacy) });
    const loaded = loadCampusDb(store)!;
    expect(loaded.fees.vendorCommissionRate).toBeGreaterThan(0);
    expect(loaded.priorityWeights).toBeDefined();
  });

  it('falls back to a fresh seed for corrupt or unrecognised data', () => {
    expect(loadCampusDb(memory({ [DB_KEY]: '{not json' }))).toBeNull();
    expect(loadCampusDb(memory({ [DB_KEY]: JSON.stringify({ hello: 'world' }) }))).toBeNull();
    expect(loadCampusDb(memory())).toBeNull();
  });

  it('keeps the session key stable', () => {
    expect(SESSION_KEY).toBe('kart-web-session-v1');
  });
});
