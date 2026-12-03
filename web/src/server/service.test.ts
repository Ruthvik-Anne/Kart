import { describe, expect, it } from 'vitest';
import { seed, type Db } from '@/mock/db';
import { ACTIONS, runAction, viewFor, type StateStore } from './service';

/** In-memory StateStore that serialises transactions and rolls back by discarding unsaved changes. */
function memoryStore(initial: Db) {
  let data = JSON.stringify(initial);
  let saves = 0;
  let tail: Promise<unknown> = Promise.resolve();
  const store: StateStore = {
    transaction: (_c, fn) => {
      const run = tail.then(() => fn({ load: async () => JSON.parse(data) as Db, save: async db => { data = JSON.stringify(db); saves++; } }));
      tail = run.catch(() => undefined);
      return run;
    },
  };
  return { store, db: () => JSON.parse(data) as Db, saves: () => saves };
}

describe('server actions', () => {
  it('rejects methods outside the allow-list', async () => {
    const m = memoryStore(seed());
    for (const name of ['constructor', 'tamperDemo', 'readThread', 'balance', '__proto__', 'post']) {
      const r = await runAction(m.store, 'main', 'u-alex', name, []);
      expect(r.ok).toBe(false);
    }
    expect(m.saves()).toBe(0);
  });

  it('every allow-listed action exists on Kart', async () => {
    const { Kart } = await import('@/mock/db');
    for (const a of ACTIONS) expect(typeof (Kart.prototype as unknown as Record<string, unknown>)[a], a).toBe('function');
  });

  it('uses the session user as actor and persists successful changes', async () => {
    const m = memoryStore(seed());
    const before = m.db().notifications.length;
    const r = await runAction(m.store, 'main', 'u-alex', 'topUp', [500]);
    expect(r.ok).toBe(true);
    expect(m.saves()).toBe(1);
    expect(m.db().entries.length).toBeGreaterThan(0);
    expect(m.db().notifications.length).toBeGreaterThanOrEqual(before);
  });

  it('enforces RBAC on the server: a student cannot change fees', async () => {
    const m = memoryStore(seed());
    const r = await runAction(m.store, 'main', 'u-alex', 'setFees', [{}, {}, {}]);
    expect(r.ok).toBe(false);
    expect(m.saves()).toBe(0);
  });

  it('does not save failed actions and rejects unknown accounts and bad args', async () => {
    const m = memoryStore(seed());
    expect((await runAction(m.store, 'main', 'u-alex', 'cancelTask', ['nope'])).ok).toBe(false);
    expect((await runAction(m.store, 'main', 'ghost', 'topUp', [10])).ok).toBe(false);
    expect((await runAction(m.store, 'main', 'u-alex', 'topUp', 'x')).ok).toBe(false);
    expect((await runAction(m.store, 'main', 'u-alex', 'topUp', new Array(20).fill(1))).ok).toBe(false);
    expect(m.saves()).toBe(0);
  });

  it('serialises concurrent top-ups without losing updates', async () => {
    const m = memoryStore(seed());
    await Promise.all(Array.from({ length: 5 }, () => runAction(m.store, 'main', 'u-alex', 'topUp', [100])));
    const { Kart } = await import('@/mock/db');
    expect(new Kart(m.db()).balance('u-alex')).toBe(2500 + 500);
  });
});

describe('viewFor', () => {
  const db = seed();
  const alex = db.users.find(u => u.id === 'u-alex')!;
  const admin = db.users.find(u => u.id === 'p-ops')!;

  it('hides audit data and other people’s ledger entries from a student', () => {
    const v = viewFor(db, alex);
    expect(v.audit).toEqual([]);
    expect(v.chain).toEqual([]);
    for (const e of v.entries) expect(e.postings.some(p => p.account.endsWith(':u-alex'))).toBe(true);
  });

  it('keeps other people’s notifications, wishlist and orders out of the snapshot', () => {
    const d = structuredClone(db);
    d.notifications.push({ id: 'N-x', userId: 'u-riya', text: 'secret', ts: 1, read: false });
    d.wishlist.push({ userId: 'u-riya', productId: 'f1', ts: 1 });
    d.orders.push({ id: 'O-x', buyerId: 'u-riya', storeId: 'v-green', kind: 'food', title: 't', amount: 1, status: 'placed', ts: 1 } as never);
    const v = viewFor(d, alex);
    expect(v.notifications.every(n => n.userId === 'u-alex')).toBe(true);
    expect(v.wishlist.every(w => w.userId === 'u-alex')).toBe(true);
    expect(v.orders.some(o => o.id === 'O-x')).toBe(false);
  });

  it('gives platform admins the full picture', () => {
    const v = viewFor(db, admin);
    expect(v.entries.length).toBe(db.entries.length);
  });

  it('ships only the people a student needs, not the whole roster', () => {
    const d = structuredClone(db);
    d.users.push({ id: 'u-outsider', name: 'Unrelated Person', roles: ['student'], campusId: 'main' });
    const v = viewFor(d, alex);
    expect(v.users.some(u => u.id === 'u-outsider')).toBe(false);
    expect(v.users.some(u => u.id === 'u-alex')).toBe(true);        // self
    expect(v.users.some(u => u.id === 'u-meera')).toBe(true);       // posts tasks Alex can see
    expect(viewFor(d, admin).users.some(u => u.id === 'u-outsider')).toBe(true);
  });

  it('shows the buyer their handover code but never the vendor or runner', () => {
    const d = structuredClone(db);
    const order = {
      id: 'KRT-code', buyerId: 'u-alex', storeId: 'st-bites', kind: 'food', title: 'Dosa', amount: 85,
      status: 'Ready', ts: 1, handoverCode: 'SECRET42',
    } as Db['orders'][number];
    d.orders.push(order);
    expect(viewFor(d, d.users.find(u => u.id === 'u-alex')!).orders.find(o => o.id === order.id)?.handoverCode).toBe('SECRET42');
    expect(viewFor(d, d.users.find(u => u.id === 'v-bites')!).orders.find(o => o.id === order.id)?.handoverCode).toBeUndefined();
    expect(viewFor(d, d.users.find(u => u.id === 'u-riya')!).orders.some(o => o.id === order.id)).toBe(false);
  });

  it('lets a student runner discover and keep their delivery jobs', () => {
    const d = structuredClone(db);
    d.orders.push({
      id: 'KRT-run', buyerId: 'u-meera', storeId: 'st-bites', kind: 'food', title: 'Bowl', amount: 120,
      status: 'Ready', ts: 1, fulfillment: 'delivery', deliveryDetails: 'Hostel B, room 12', handoverCode: 'ABC123',
    } as Db['orders'][number]);
    const runner = d.users.find(u => u.id === 'u-alex')!;
    expect(viewFor(d, runner).orders.some(o => o.id === 'KRT-run')).toBe(true);
    const assigned = structuredClone(d);
    assigned.orders.find(o => o.id === 'KRT-run')!.runnerId = 'u-alex';
    assigned.orders.find(o => o.id === 'KRT-run')!.status = 'Collected';
    expect(viewFor(assigned, runner).orders.some(o => o.id === 'KRT-run')).toBe(true);
  });

  it('keeps chain and full ledger visibility to platform admins', () => {
    const campus = viewFor(db, db.users.find(u => u.id === 'a-dean')!);
    const platform = viewFor(db, db.users.find(u => u.id === 'p-ops')!);
    expect(campus.chain).toEqual([]);
    expect(platform.chain.length).toBe(db.chain.length);
  });

  it('keeps other students’ pending events, withdrawn listings and workflows private', () => {
    const d = structuredClone(db);
    d.events.push({ id: 'E-x', hostId: 'u-riya', name: 'Draft party', desc: '', icon: '🎉', place: 'Hall', date: 1, price: 0, seats: 10, status: 'pending' });
    d.listings.push({ id: 'L-x', sellerId: 'u-riya', kind: 'sale', name: 'Withdrawn', price: 1, condition: 'Good', desc: '', icon: '📦', status: 'withdrawn', cycle: 0 });
    d.workflows.push({ id: 'W-x', ownerId: 'u-riya', title: 'Private plan', taskIds: [], createdAt: 1 });
    const v = viewFor(d, alex);
    expect(v.events.some(e => e.id === 'E-x')).toBe(false);
    expect(v.listings.some(l => l.id === 'L-x')).toBe(false);
    expect(v.workflows.some(w => w.id === 'W-x')).toBe(false);
    expect(v.vendorApps).toEqual([]);
    const own = viewFor(d, d.users.find(u => u.id === 'u-riya')!);
    expect(own.events.some(e => e.id === 'E-x')).toBe(true);
    expect(own.listings.some(l => l.id === 'L-x')).toBe(true);
    expect(own.workflows.some(w => w.id === 'W-x')).toBe(true);
  });
});
