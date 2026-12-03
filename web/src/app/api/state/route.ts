import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@/server/auth';
import { database } from '@/server/database';
import { emptyState, Kart, type Db, type Result } from '@/mock/db';
import type { User } from '@/rbac/policy';
import { jsonRequest, sameOrigin } from '@/server/http';
import { pgStore } from '@/server/pgStore';
import { viewFor } from '@/server/service';
import { rateLimit } from '@/server/rateLimit';

export const dynamic = 'force-dynamic';

// Explicit allow-list of mutations the client may invoke. Every entry is still re-checked by the
// permission layer inside Kart, and the session identity is always the first argument.
const ACTIONS = new Set([
  // campus commerce
  'placeOrder', 'checkout', 'printRequest', 'placePrintOrder', 'cancelOrder', 'reviewOrder',
  'advanceOrder', 'verifyHandover', 'acceptDelivery', 'handoverToRunner', 'deliverOrder',
  'topUp',
  // tasks, chat and workflows
  'postTask', 'createWorkflow', 'placeBid', 'acceptBid', 'startWork', 'submitWork', 'approveMilestone',
  'requestChanges', 'cancelTask', 'openDispute', 'resolveDispute', 'reviewTask',
  'sendMessage', 'sendQuote', 'respondQuote',
  // marketplace, events, services
  'createListing', 'withdrawListing', 'reserveListing', 'confirmHandover', 'cancelReservation',
  'submitEvent', 'reviewEvent', 'registerEvent',
  'offerService', 'requestProviderVerification', 'requestStudentVerification', 'reviewVerification',
  // campus operations
  'registerVendor', 'reviewVendor', 'addProduct', 'setStock', 'toggleStore', 'settle', 'setFees',
  'markAllRead', 'markNotificationRead',
  // audit chain
  'anchor', 'tamperDemo',
]);

async function ensureState(campusId: string) {
  await database().query(
    'INSERT INTO campus_state (campus_id, data) VALUES ($1, $2::jsonb) ON CONFLICT (campus_id) DO NOTHING',
    [campusId, JSON.stringify(emptyState())]);
}

/** Refresh the identity fields on the campus user row; report whether anything needs persisting. */
function ensureUser(state: Db, identity: User): { user: User; changed: boolean } {
  const existing = state.users.find(u => u.id === identity.id);
  if (existing) {
    const changed = existing.name !== identity.name || existing.roles.join() !== identity.roles.join();
    if (changed) Object.assign(existing, { name: identity.name, roles: identity.roles, campusId: identity.campusId });
    return { user: existing, changed };
  }
  const user = { id: identity.id, name: identity.name, roles: identity.roles, campusId: identity.campusId };
  state.users.push(user);
  return { user, changed: true };
}

export async function GET() {
  const identity = await currentUser();
  if (!identity) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  try {
    await ensureState(identity.campusId);
    const state = await pgStore.transaction(identity.campusId, async tx => {
      const snapshot = await tx.load();
      const { changed } = ensureUser(snapshot, identity);
      if (changed) await tx.save(snapshot);
      return viewFor(snapshot, identity);
    });
    return NextResponse.json({ state }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[state] read failed:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Campus data is unavailable.' }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  if (!jsonRequest(req) || !sameOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }
  const identity = await currentUser();
  if (!identity) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const raw = await req.text();
  if (raw.length > 100_000) return NextResponse.json({ error: 'Request is too large.' }, { status: 413 });
  let input: { action?: unknown; args?: unknown };
  try { input = JSON.parse(raw); } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400 }); }
  if (typeof input.action !== 'string' || !ACTIONS.has(input.action) || !Array.isArray(input.args)) {
    return NextResponse.json({ error: 'This action is unavailable until its production service is connected.' }, { status: 400 });
  }
  if ((input.action === 'verifyHandover' || input.action === 'deliverOrder') && !rateLimit(`handover:${identity.id}`, 10, 60_000)) {
    return NextResponse.json({ error: 'Too many code attempts. Try again in a minute.' }, { status: 429 });
  }
  try {
    await ensureState(identity.campusId);
    const output = await pgStore.transaction(identity.campusId, async tx => {
      const state = await tx.load();
      const { user: actor } = ensureUser(state, identity);
      const kart = new Kart(state);
      const action = input.action as keyof Kart;
      const method = kart[action];
      if (typeof method !== 'function') throw new Error('Invalid action.');
      const args = input.args as unknown[];
      if (action === 'sendMessage' && Array.isArray(args[3]) && args[3].length) {
        return { result: { ok: false, error: 'Attachments are unavailable until file storage is connected.' } as Result, state: viewFor(state, actor) };
      }
      if (action === 'registerEvent') {
        const event = state.events.find(e => e.id === args[1]);
        if (event?.price) return { result: { ok: false, error: 'Paid registration is unavailable until payments are connected.' } as Result, state: viewFor(state, actor) };
      }
      const result = (method as (...values: unknown[]) => Result).call(kart, actor, ...args.slice(1));
      if (result.ok) await tx.save(kart.db);
      return { result, state: viewFor(kart.db, actor) };
    });
    return NextResponse.json(output, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[state] action failed:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Could not save this change.' }, { status: 500 });
  }
}
