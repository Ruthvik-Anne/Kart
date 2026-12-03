'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useKart } from '@/mock/StoreProvider';
import { Modal, cx, kc, when } from './ui';
import { canVisit, navFor } from '@/rbac/policy';

interface Hit {
  id: string;
  title: string;
  meta: string;
  href: string;
  group: string;
  icon: string;
}

/**
 * One search box for the whole campus. Students should not have to remember
 * which of eight modules hides the thing they want.
 */
export function GlobalSearch({ onClose }: { onClose: () => void }) {
  const { k, me } = useKart();
  const router = useRouter();
  const [q, setQ] = useState('');

  const hits = useMemo<Hit[]>(() => {
    const query = q.trim().toLowerCase();
    if (!me) return [];

    // Pages double as commands: "wallet", "print", "sell" all work.
    const pages: Hit[] = navFor(me)
      .filter(n => n.label.toLowerCase().includes(query) || n.href.includes(query))
      .slice(0, 4)
      .map(n => ({ id: `page-${n.href}`, title: n.label, meta: 'Go to page', href: n.href, group: 'Pages', icon: '→' }));

    if (query.length < 2) return pages;

    const products: Hit[] = k.db.products
      .filter(p => `${p.name} ${p.desc}`.toLowerCase().includes(query))
      .slice(0, 5)
      .map(p => ({
        id: `p-${p.id}`, title: p.name, href: `/product/${p.id}`, group: 'Food & supplies', icon: p.icon,
        meta: `${kc(p.price)} · ${k.store(p.storeId)?.name ?? 'Campus store'}`,
      }));

    const listings: Hit[] = k.db.listings
      .filter(l => l.status === 'active' && l.sellerId !== me.id && `${l.name} ${l.desc}`.toLowerCase().includes(query))
      .slice(0, 4)
      .map(l => ({
        id: `l-${l.id}`, title: l.name, href: '/marketplace', group: 'Buy / sell / rent', icon: l.icon,
        meta: `${kc(l.price)}${l.kind === 'rent' ? ' / day' : ''}${l.place ? ` · ${l.place}` : ''}`,
      }));

    const tasks: Hit[] = k.db.tasks
      .filter(t => ['open', 'bidding'].includes(t.status) && `${t.title} ${t.category}`.toLowerCase().includes(query))
      .slice(0, 4)
      .map(t => ({
        id: `t-${t.id}`, title: t.title, href: '/tasks', group: 'Task board', icon: '⚡',
        meta: `${kc(t.budget)} · ${t.category}`,
      }));

    // Print requests land in the buyer's orders, so search that collection too.
    const printJobs: Hit[] = k.db.orders
      .filter(o => o.kind === 'print' && o.buyerId === me.id && `${o.title} ${o.id}`.toLowerCase().includes(query))
      .slice(0, 3)
      .map(o => ({
        id: `o-${o.id}`, title: o.title, href: '/orders', group: 'Print jobs', icon: '🖨️',
        meta: `${kc(o.amount)} · ${o.status} · ${o.id}`,
      }));

    const events: Hit[] = k.db.events
      .filter(e => e.status === 'approved' && e.date > Date.now() && `${e.name} ${e.desc}`.toLowerCase().includes(query))
      .slice(0, 4)
      .map(e => ({
        id: `e-${e.id}`, title: e.name, href: '/events', group: 'Events', icon: '🎟️',
        meta: `${e.price ? kc(e.price) : 'Free'} · ${when(e.date)}`,
      }));

    // Only offer destinations this user can actually open; the guard would otherwise
    // answer with an access-denied page.
    return [...pages, ...products, ...listings, ...tasks, ...printJobs, ...events]
      .filter(h => canVisit(me, h.href));
  }, [q, k, me]);

  const groups = useMemo(() => {
    const order = ['Pages', 'Print jobs', 'Food & supplies', 'Buy / sell / rent', 'Task board', 'Events'];
    const map = new Map<string, Hit[]>();
    for (const h of hits) map.set(h.group, [...(map.get(h.group) ?? []), h]);
    return order.filter(g => map.has(g)).map(g => [g, map.get(g)!] as const);
  }, [hits]);

  const go = (href: string) => { onClose(); router.push(href); };

  return (
    <Modal title="Search KART" subtitle="Food, print, tasks, listings and events — one box." onClose={onClose} wide>
      <div className="relative">
        <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
          <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" />
        </svg>
        <input
          autoFocus
          value={q}
          onChange={e => setQ(e.target.value)}
          aria-label="Search KART"
          placeholder="Try “dosa”, “print”, “cycle”, “wallet”…"
          className="h-12 w-full rounded-xl border border-line bg-surface-2 pl-10 pr-4 text-sm text-ink outline-none focus:border-brand-700 focus:bg-surface"
        />
      </div>

      <div className="mt-4 max-h-[55vh] overflow-auto">
        {q.trim().length === 0 && (
          <div className="rounded-xl border border-dashed border-line bg-surface-2 p-4">
            <p className="text-xs font-bold text-ink">Search the whole campus</p>
            <p className="mt-1 text-[11px] text-muted">Products, print jobs, tasks, resale listings, events and pages all show up here.</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {['dosa', 'print', 'task', 'cycle', 'wallet'].map(term => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setQ(term)}
                  className="rounded-full border border-line bg-surface px-2.5 py-1 text-[10px] font-bold text-muted hover:border-brand-200 hover:text-brand-900"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
        )}

        {q.trim().length > 0 && hits.length === 0 && (
          <div className="p-6 text-center">
            <p className="text-sm font-bold text-ink">Nothing found for “{q.trim()}”</p>
            <p className="mt-1 text-[11px] text-muted">Try a shorter word, or browse from the sidebar.</p>
          </div>
        )}

        {groups.map(([group, items]) => (
          <section key={group} className="mb-3">
            <h3 className="px-1 pb-1.5 text-[9px] font-bold uppercase tracking-[2px] text-muted">{group}</h3>
            <div className="grid gap-1">
              {items.map(h => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => go(h.href)}
                  className={cx(
                    'flex items-center gap-3 rounded-xl border border-transparent px-2.5 py-2 text-left transition-colors',
                    'hover:border-line hover:bg-surface-2 focus-visible:border-brand-700 focus-visible:bg-surface-2',
                  )}
                >
                  <span className="grid h-8 w-8 flex-none place-items-center rounded-lg bg-brand-50 text-base" aria-hidden>{h.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-bold text-ink">{h.title}</span>
                    <span className="block truncate text-[10px] text-muted">{h.meta}</span>
                  </span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="flex-none text-muted" aria-hidden>
                    <path d="M9 18l6-6-6-6" />
                  </svg>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>

      <p className="mt-3 border-t border-line pt-3 text-[10px] text-muted">
        <kbd className="rounded border border-line bg-surface-2 px-1.5 py-0.5 font-bold">Esc</kbd> to close
        <span className="mx-2">·</span>
        <kbd className="rounded border border-line bg-surface-2 px-1.5 py-0.5 font-bold">⌘K</kbd> or <kbd className="rounded border border-line bg-surface-2 px-1.5 py-0.5 font-bold">Ctrl K</kbd> to open anywhere
      </p>
    </Modal>
  );
}
