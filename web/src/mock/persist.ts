// Saved demo state lives in localStorage. The key carries a schema version, so a key bump
// needs a migration path: reseeding would silently drop a returning user's orders and listings.
import { emptyState, type Db } from './db';

export const DB_KEY = 'kart-web-db-v5';
export const SESSION_KEY = 'kart-web-session-v1';
const LEGACY_DB_KEYS = ['kart-web-db-v4'];

const COLLECTIONS: (keyof Db)[] = [
  'users', 'entries', 'tasks', 'listings', 'events', 'tickets', 'vendorApps', 'stores',
  'products', 'orders', 'reviews', 'workflows', 'promos', 'promoUses', 'wishlist',
];

type Store = Pick<Storage, 'getItem' | 'setItem'>;

function parseDb(raw: string | null): Db | null {
  if (!raw) return null;
  try {
    const db = JSON.parse(raw) as Db;
    if (!db || typeof db !== 'object') return null;
    return COLLECTIONS.every(key => Array.isArray(db[key])) ? db : null;
  } catch { return null; }
}

/** Current campus snapshot, falling back to the previous key and re-saving it under the new one. */
export function loadCampusDb(storage: Store): Db | null {
  const current = parseDb(storage.getItem(DB_KEY));
  if (current) return current;
  for (const key of LEGACY_DB_KEYS) {
    const legacy = parseDb(storage.getItem(key));
    if (!legacy) continue;
    // Collections added since that snapshot keep their defaults; saved rows win.
    const migrated: Db = { ...emptyState(), ...legacy };
    try { storage.setItem(DB_KEY, JSON.stringify(migrated)); } catch { /* storage full or blocked */ }
    return migrated;
  }
  return null;
}
