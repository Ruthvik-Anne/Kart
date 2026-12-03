// Database-agnostic server logic: runs one Kart action under a state lock and builds the per-user view.
// No Next.js or pg imports here so it can be unit tested with an in-memory store.
import { Kart, type Db, type Result } from '@/mock/db';
import type { User } from '@/rbac/policy';

/** Every mutating Kart method the browser may call. The actor is always the session user, never client supplied. */
export const ACTIONS = [
  'acceptBid', 'acceptDelivery', 'addProduct', 'advanceOrder', 'anchor', 'approveMilestone', 'cancelOrder', 'cancelReservation', 'cancelTask', 'checkout',
  'confirmHandover', 'createListing', 'createWorkflow', 'deliverOrder', 'handoverToRunner', 'markAllRead', 'markNotificationRead', 'offerService', 'placeBid', 'postTask',
  'printRequest', 'registerEvent', 'registerVendor', 'requestProviderVerification', 'requestStudentVerification', 'reserveListing', 'resolveDispute', 'respondQuote',
  'reviewEvent', 'reviewOrder', 'reviewProduct', 'reviewTask', 'reviewVendor', 'reviewVerification', 'savePromo', 'sendMessage',
  'sendQuote', 'setFees', 'setStock', 'settle', 'startWork', 'submitEvent', 'togglePromo', 'toggleStore', 'toggleWishlist', 'topUp',
  'submitWork', 'requestChanges', 'openDispute', 'verifyHandover', 'withdrawListing',
] as const;
export type ActionName = (typeof ACTIONS)[number];
const ALLOWED = new Set<string>(ACTIONS);

export interface StateTx { load(): Promise<Db>; save(db: Db): Promise<void> }
export interface StateStore { transaction<T>(campusId: string, fn: (tx: StateTx) => Promise<T>): Promise<T> }

const MAX_ARGS = 8;

export async function runAction(store: StateStore, campusId: string, actorId: string, method: string, args: unknown): Promise<Result<Record<string, unknown>>> {
  if (!ALLOWED.has(method)) return { ok: false, error: 'Unknown action.' };
  if (!Array.isArray(args) || args.length > MAX_ARGS) return { ok: false, error: 'Invalid request.' };
  return store.transaction(campusId, async tx => {
    const db = await tx.load();
    const kart = new Kart(db);
    const actor = kart.user(actorId);
    if (!actor) return { ok: false as const, error: 'Account not found.' };
    const fn = (kart as unknown as Record<string, (...a: unknown[]) => unknown>)[method];
    if (typeof fn !== 'function') return { ok: false as const, error: 'Unknown action.' };
    const result = await fn.call(kart, actor, ...args) as Result<Record<string, unknown>> | undefined;
    if (!result || typeof result !== 'object' || !('ok' in result)) return { ok: false as const, error: 'Action failed.' };
    if (result.ok) await tx.save(kart.db);
    return result;
  });
}

const isPlatform = (u: User) => u.roles.includes('platform_admin');
const isStaff = (u: User) => isPlatform(u) || u.roles.includes('campus_admin');

/**
 * Only the people attached to this user's own data (posters, sellers, hosts, runners,
 * providers). Staff get the roster; everyone else cannot enumerate it from the snapshot.
 */
export function peopleFor(d: Db, user: User, staff: boolean): Db['users'] {
  if (staff) return d.users;
  const keep = new Set<string>([user.id]);
  const add = (id?: string) => { if (id) keep.add(id); };
  d.profiles.forEach(p => add(p.userId));
  d.stores.forEach(s => add(s.vendorId));
  d.tasks.forEach(t => {
    add(t.posterId); add(t.assigneeId); add(t.disputedBy);
    t.bids.forEach(b => add(b.providerId));
  });
  d.listings.forEach(l => { add(l.sellerId); add(l.buyerId); });
  d.events.forEach(e => add(e.hostId));
  d.messages.forEach(m => add(m.senderId));
  d.services.forEach(s => add(s.providerId));
  d.orders.forEach(o => { add(o.buyerId); add(o.runnerId); });
  d.reviews.forEach(r => { add(r.fromId); add(r.toId); });
  d.verifications.forEach(v => add(v.userId));
  d.tickets.forEach(t => add(t.userId));
  d.workflows.forEach(w => add(w.ownerId));
  return d.users.filter(u => keep.has(u.id));
}

/**
 * What this user may see. The browser holds a snapshot, so anything not needed for the user's
 * own pages is removed here. Every route ({state,session,action}) returns this same view — a
 * second, looser implementation is how rosters and handover codes leak.
 */
export function viewFor(db: Db, user: User): Db {
  const kart = new Kart(structuredClone(db));
  const d = kart.db;
  const staff = isStaff(user);
  const mine = (account: string) => account.endsWith(`:${user.id}`) || (!!user.storeId && account.endsWith(`:${user.storeId}`));
  // Delivery jobs are campus-wide: a runner must see the shop, window and drop point before accepting.
  const deliveryBoard = (o: Db['orders'][number]) => o.fulfillment === 'delivery' && ['Ready', 'Out for delivery'].includes(o.status);
  d.messages = d.messages.filter(m => kart.canReadThread(user, m.threadKey));
  d.notifications = d.notifications.filter(n => n.userId === user.id);
  d.wishlist = d.wishlist.filter(w => w.userId === user.id);
  d.promoUses = d.promoUses.filter(p => staff || p.userId === user.id);
  d.orders = d.orders
    .filter(o => staff || o.buyerId === user.id || o.runnerId === user.id
      || (!!user.storeId && o.storeId === user.storeId)
      || (user.roles.includes('student') && deliveryBoard(o)))
    // Only the buyer needs the pickup/delivery code; a vendor or runner must collect it from them.
    .map(o => o.buyerId === user.id ? o : { ...o, handoverCode: undefined, files: o.storeId === user.storeId ? o.files : undefined });
  d.verifications = d.verifications.filter(v => staff || v.userId === user.id);
  d.tickets = d.tickets.filter(t => staff || t.userId === user.id);
  if (!staff) {
    // Pending events, withdrawn listings, other people's workflows and vendor applications
    // are campus-operations data, not marketplace data.
    d.events = d.events.filter(e => e.status === 'approved' || e.hostId === user.id);
    d.listings = d.listings.filter(l => l.status !== 'withdrawn' || l.sellerId === user.id || l.buyerId === user.id);
    d.workflows = d.workflows.filter(w => w.ownerId === user.id);
    d.vendorApps = [];
  }
  // Task files and milestone deliverables belong to the poster and assignee only.
  d.tasks = d.tasks.map(t => (t.posterId === user.id || t.assigneeId === user.id || staff)
    ? t : { ...t, attachments: [], milestones: t.milestones.map(m => ({ ...m, deliverables: [] })) });
  if (!isPlatform(user)) {
    d.chain = [];
    // Ledger visibility follows the permission model: only platform admins see the whole book.
    d.entries = d.entries
      .filter(e => e.postings.some(p => mine(p.account)))
      .map(e => ({ ...e, postings: e.postings.map(p => mine(p.account) ? p : { ...p, account: 'COUNTERPARTY' }) }));
  }
  if (!staff) {
    d.audit = [];
    // A student only needs the people attached to their own (already filtered) data, so the roster stays server-side.
    d.users = peopleFor(d, user, false);
  }
  return d;
}
