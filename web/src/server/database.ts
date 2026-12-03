import 'server-only';
import { Pool, type PoolClient } from 'pg';
import type { Db } from '@/mock/db';

let pool: Pool | undefined;

/** Thrown when a state row changed between load and save, so the caller can retry against fresh data. */
export class StateConflict extends Error {
  constructor() { super('Campus state changed while this action was running.'); this.name = 'StateConflict'; }
}

export function database(): Pool {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required in server mode.');
  return pool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 10, ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: true } : undefined });
}

export async function transaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await database().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Read the campus snapshot without holding a row lock. Concurrency is handled at save time:
 * an action only commits if the version it read is still current (optimistic locking).
 * This keeps read-heavy pages from queueing behind every order on the same campus row.
 */
export async function readState(client: PoolClient, campusId: string): Promise<{ state: Db; version: string }> {
  const row = await client.query<{ data: Db; version: string }>('SELECT data, version FROM campus_state WHERE campus_id = $1', [campusId]);
  if (row.rowCount !== 1) throw new Error(`Campus ${campusId} is not initialized.`);
  return { state: row.rows[0].data, version: row.rows[0].version };
}

/** Write a snapshot only if `version` is still the current one; otherwise throw StateConflict. */
export async function saveState(client: PoolClient, campusId: string, state: Db, version: string): Promise<void> {
  const result = await client.query(
    'UPDATE campus_state SET data = $2::jsonb, version = version + 1, updated_at = now() WHERE campus_id = $1 AND version = $3',
    [campusId, JSON.stringify(state), version]);
  if (result.rowCount !== 1) throw new StateConflict();
}

export interface OptimisticContext {
  client: PoolClient;
  state: Db;
  /** Persist the (usually mutated) snapshot. Call it once the action succeeded. */
  save: (db?: Db) => Promise<void>;
}

const MAX_ATTEMPTS = 8;

/** Exponential backoff with jitter, so competing writers do not retry in lockstep. */
function retryDelay(attempt: number): number {
  const base = Math.min(5 * 2 ** (attempt - 1), 200);
  return base + Math.random() * base;
}

/**
 * Run a state action without holding a row lock. The write only lands if the version read at
 * the start is still current; a losing attempt is replayed against fresh state. Actions are
 * plain functions over the snapshot, so a replay is safe: the conflicting transaction rolled back.
 * Contention is bounded: after MAX_ATTEMPTS the StateConflict surfaces so the route can answer
 * 409 (retryable) instead of the client mistaking it for a lost connection.
 */
export async function optimistic<T>(campusId: string, fn: (ctx: OptimisticContext) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await transaction(async client => {
        const { state, version } = await readState(client, campusId);
        return fn({ client, state, save: db => saveState(client, campusId, db ?? state, version) });
      });
    } catch (error) {
      if (!(error instanceof StateConflict) || attempt >= MAX_ATTEMPTS) throw error;
      await new Promise(resolve => setTimeout(resolve, retryDelay(attempt)));
    }
  }
}
