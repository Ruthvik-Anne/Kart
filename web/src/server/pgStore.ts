import 'server-only';
import type { StateStore } from './service';
import { optimistic } from './database';

/** Postgres-backed StateStore: optimistic concurrency, so reads and actions do not queue on one row lock. */
export const pgStore: StateStore = {
  transaction: (campusId, fn) => optimistic(campusId, ({ state, save }) => fn({
    load: async () => state,
    save,
  })),
};
