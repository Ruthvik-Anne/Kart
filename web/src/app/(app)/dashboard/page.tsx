'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useKart } from '@/mock/StoreProvider';
import { TaskCard } from '@/components/TaskCard';
import { Badge, Card, Empty, kc, PageHead, Stat, StatGrid, when } from '@/components/ui';
import { Art, type ArtName } from '@/components/Icon3D';
import { AnimatedNumber, Lift, Stagger, StaggerItem } from '@/components/motion';

const MODULES: { href: string; art: ArtName; title: string; sub: string }[] = [
  { href: '/food',        art: 'food',        title: 'Food & Canteen',   sub: 'Order for pickup' },
  { href: '/xerox',       art: 'printing',    title: 'Xerox & Print',    sub: 'Documents made easy' },
  { href: '/shop',        art: 'books',       title: 'Supplies & Merch', sub: 'Everything for class' },
  { href: '/tasks',       art: 'checklist',   title: 'Task Board',       sub: 'Earn KC and get help' },
  { href: '/services',    art: 'handshake',   title: 'Student Services', sub: 'Skills from peers' },
  { href: '/marketplace', art: 'shop',        title: 'Buy / Sell / Rent', sub: 'Campus-to-campus' },
  { href: '/events',      art: 'party',       title: 'Events',           sub: 'See what\'s on' },
  { href: '/wallet',      art: 'wallet',      title: 'KC Wallet',        sub: 'Balance and history' },
];

export default function Dashboard() {
  const { k, me } = useKart();
  const [copied, setCopied] = useState(false);
  if (!me) return null;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const orders = k.db.orders.filter(o => o.buyerId === me.id);
  const active = orders.filter(o => ['Placed', 'Preparing', 'Ready'].includes(o.status));
  const myTasks = k.db.tasks.filter(t => t.posterId === me.id || t.assigneeId === me.id);
  const working = k.db.tasks.filter(t => t.assigneeId === me.id && ['assigned', 'in_progress', 'review'].includes(t.status));
  const top = k.db.tasks
    .filter(t => ['open', 'bidding'].includes(t.status) && t.posterId !== me.id)
    .map(t => ({ t, s: k.priority(t).score }))
    .sort((a, b) => b.s - a.s)
    .slice(0, 3);

  const todayDate = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <>
      {/* Hero greeting */}
      <div className="relative mb-7 animate-fade-in">
        <Art name="welcome" size={128} className="pointer-events-none absolute -top-8 right-0 hidden select-none lg:block" />
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[2px] text-gold-600">
          <span className="h-px w-4 bg-gold-500 inline-block" />
          {todayDate}
        </div>
        <h1 className="mt-1.5 font-display text-[28px] font-bold tracking-tight text-ink">
          {greeting}, {me.name.split(' ')[0]} 👋
        </h1>
        <p className="mt-1 text-sm text-muted">Everything you need on campus, in one place.</p>
      </div>

      {/* Live order strip: the one thing a hungry student opens the app for */}
      {active.length > 0 && (
        <Link
          href="/orders"
          className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-3.5 transition-colors hover:bg-brand-100"
        >
          <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-brand-900 text-base text-cream-50" aria-hidden>◫</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-brand-700">Continue where you left off</span>
            <span className="block truncate text-sm font-bold text-ink">
              {active[0].title} · <span className="text-brand-800">{active[0].status}</span>
            </span>
          </span>
          <span className="text-[11px] font-bold text-brand-800">
            {kc(active[0].amount)} →
          </span>
        </Link>
      )}

      {/* One live promo, with the code one tap away */}
      {k.db.promos.find(p => p.active) && (() => {
        const promo = k.db.promos.find(p => p.active)!;
        return (
          <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-gold-100 bg-gold-50 px-3.5 py-3">
            <span className="text-base" aria-hidden>🏷️</span>
            <span className="text-xs font-bold text-gold-700">{promo.label}</span>
            <button
              type="button"
              onClick={() => { void navigator.clipboard?.writeText(promo.code).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }}
              className="rounded-lg border border-dashed border-gold-600/50 bg-surface px-2.5 py-1 font-mono text-[11px] font-extrabold tracking-wider text-brand-900 hover:border-gold-600"
              aria-label={`Copy promo code ${promo.code}`}
            >
              {copied ? 'Copied ✓' : promo.code}
            </button>
            <Link href="/food" className="ml-auto text-[11px] font-bold text-brand-800 underline hover:no-underline">
              Use on Food & Canteen →
            </Link>
          </div>
        );
      })()}

      {/* Stats row */}
      <StatGrid>
        <Stat
          label="Wallet"
          value={<><AnimatedNumber value={k.balance(me.id)} /> KC</>}
          note="Demo credits"
          art="card"
          accent
        />
        <Stat label="Active orders" value={active.length} note={`${orders.length} total`} art="foodDelivery" />
        <Stat label="My tasks" value={myTasks.length} note={`${working.length} in progress`} art="checklist" />
        <Stat
          label="Unread"
          value={k.db.notifications.filter(n => n.userId === me.id && !n.read).length}
          note="notifications"
          art="speaker"
        />
      </StatGrid>

      {/* Quick access grid */}
      <section aria-label="Quick access" className="mb-8">
        <h2 className="mb-3 font-display text-lg font-bold text-ink">Quick access</h2>
        <Stagger className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {MODULES.map(({ href, art, title, sub }) => (
            <StaggerItem key={href} className="h-full">
              <Lift className="h-full">
                <Link
                  href={href}
                  className="group flex h-full flex-col items-center gap-2 rounded-2xl border border-line bg-surface p-4 text-center transition-[border-color,box-shadow] duration-200 hover:border-brand-200 hover:shadow-md"
                >
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50/70 transition-transform duration-200 group-hover:scale-110">
                    <Art name={art} size={38} />
                  </span>
                  <div>
                    <div className="text-[11px] font-bold text-ink leading-tight">{title}</div>
                    <div className="text-[9px] text-muted leading-snug mt-0.5">{sub}</div>
                  </div>
                </Link>
              </Lift>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Top tasks */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-ink">Top of the task board</h2>
            <Link href="/tasks" className="text-[11px] font-bold text-brand-800 hover:underline">View all →</Link>
          </div>
          {top.length === 0
            ? <Empty icon="⚡" title="No open tasks right now">Check back soon or post your own.</Empty>
            : <div className="grid gap-3">{top.map(({ t }) => <TaskCard key={t.id} t={t} />)}</div>}
        </section>

        {/* Recent activity */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-ink">Recent activity</h2>
            <Link href="/orders" className="text-[11px] font-bold text-brand-800 hover:underline">All orders →</Link>
          </div>

          {orders.length === 0 && working.length === 0
            ? <Empty icon="🌱" title="Nothing yet">Order food, print a document or post a task to get started.</Empty>
            : (
              <Card className="!p-0 overflow-hidden">
                {[
                  ...working.map(t => ({
                    id: t.id,
                    icon: '⚡',
                    title: t.title,
                    sub: `Task · ${t.status.replace('_', ' ')}`,
                    badge: <Badge tone="blue" dot>{t.status.replace('_', ' ')}</Badge>,
                    href: `/tasks/${t.id}`,
                  })),
                  ...orders.slice(0, 5).map(o => ({
                    id: o.id,
                    icon: o.kind === 'print' ? '🖨️' : o.kind === 'food' ? '🍽️' : '📐',
                    title: o.title,
                    sub: `${o.id} · ${when(o.ts)}`,
                    badge: <Badge tone={o.status === 'Cancelled' ? 'red' : o.status === 'Ready' ? 'amber' : 'green'} dot>{o.status}</Badge>,
                    href: '/orders',
                  })),
                ].map((r, i) => (
                  <Link
                    key={r.id}
                    href={r.href}
                    className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0 transition-colors hover:bg-surface-2"
                  >
                    <span className="grid h-9 w-9 flex-none place-items-center rounded-xl bg-brand-50 text-lg" aria-hidden>{r.icon}</span>
                    <div className="min-w-0 flex-1">
                      <b className="block truncate text-xs text-ink">{r.title}</b>
                      <span className="text-[10px] text-muted">{r.sub}</span>
                    </div>
                    {r.badge}
                  </Link>
                ))}
              </Card>
            )}
        </section>
      </div>
    </>
  );
}
