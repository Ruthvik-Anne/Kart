import { body, guard, json } from '@/server/http';
import { pgStore } from '@/server/pgStore';
import { StateConflict } from '@/server/database';
import { rateLimit } from '@/server/rateLimit';
import { runAction, viewFor } from '@/server/service';

export const dynamic = 'force-dynamic';

/** Runs one permission-checked Kart action as the signed-in user and returns their refreshed snapshot. */
export async function POST(req: Request) {
  const g = await guard(req);
  if ('response' in g) return g.response;
  const { method, args } = await body(req);
  if (typeof method !== 'string') return json({ ok: false, error: 'Invalid request.' }, 400);
  // Handover codes are guessed through this endpoint too, not only /api/state.
  if ((method === 'verifyHandover' || method === 'deliverOrder') && !rateLimit(`handover:${g.user.id}`, 10, 60_000)) {
    return json({ result: { ok: false, error: 'Too many code attempts. Try again in a minute.' } }, 429);
  }
  const campus = g.user.campusId || 'main';
  try {
    const result = await runAction(pgStore, campus, g.user.id, method, args ?? []);
    const db = await pgStore.transaction(campus, tx => tx.load());
    return json({ result, db: viewFor(db, g.user) });
  } catch (error) {
    // Losing a write race is retryable, not a connectivity failure: tell the client so.
    if (error instanceof StateConflict) {
      return json({ result: { ok: false, error: 'The campus is busy right now. Please try again.' } }, 409);
    }
    console.error('[action] failed:', error instanceof Error ? error.message : error);
    return json({ result: { ok: false, error: 'Could not save this change.' } }, 500);
  }
}
