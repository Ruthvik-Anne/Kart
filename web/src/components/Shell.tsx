'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { canVisit, homeFor, navFor, type NavItem, type Role } from '@/rbac/policy';
import { useKart } from '@/mock/StoreProvider';
import { useCart } from '@/components/CartProvider';
import { Button, Empty, cx, kc } from '@/components/ui';
import { ItemImage } from '@/components/ItemImage';
import { GlobalSearch } from '@/components/GlobalSearch';
import { Icon3D, navArt, type Icon3DName } from '@/components/Icon3D';
import { Bump, PageTransition } from '@/components/motion';

const ROLE_LABEL: Record<Role, string> = {
  student: 'Student',
  vendor: 'Vendor',
  campus_admin: 'Campus Admin',
  platform_admin: 'Platform Admin',
};

const SECTION_ORDER: NavItem['section'][] = ['Campus', 'Work', 'Store', 'More', 'Admin'];

const SECTION_ICONS: Partial<Record<NavItem['section'], string>> = {
  Campus: '🏫',
  Work: '⚡',
  Store: '🏪',
  More: '✦',
  Admin: '⚙',
};

export function Shell({ children }: { children: React.ReactNode }) {
  const { ready, me, k, signIn, signOut, reset, version, mode } = useKart();
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const cart = useCart();
  const reduce = useReducedMotion();

  useEffect(() => { if (ready && !me) router.replace('/login'); }, [ready, me, router]);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(v => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!ready || !me) {
    return (
      <div className="grid min-h-screen place-items-center">
        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center gap-2.5 font-display text-3xl font-extrabold tracking-tighter text-brand-900">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-gold-500 text-xl text-brand-950">K</span>
            KART
          </div>
          <div className="flex items-center gap-2 text-sm text-muted">
            <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="31.4" strokeDashoffset="12" />
            </svg>
            Loading…
          </div>
        </div>
      </div>
    );
  }

  const items = navFor(me);
  const unread = k.unreadCount(me.id);
  const role = ROLE_LABEL[me.roles[0]];
  const store = me.storeId ? k.store(me.storeId) : undefined;
  const allowed = canVisit(me, path);

  // Thumb-zone navigation for phones. Five destinations at most; everything else lives in the drawer.
  const student = me.roles.includes('student');
  const vendor = me.roles.includes('vendor');
  const preferred: { href: string; label: string; art?: Icon3DName; icon: string; badge: number }[] = student
    ? [
        { href: '/dashboard', label: 'Home', art: 'home', icon: 'M3 10.5 12 3l9 7.5V21H15v-7H9v7H4a1 1 0 0 1-1-1z', badge: 0 },
        { href: '/food', label: 'Food', art: 'food', icon: 'M4 3v8a3 3 0 0 0 6 0V3M7 3v18M17 3c-1.5 2-2 4-2 6s.5 3 2 3v9', badge: cart.count },
        { href: '/tasks', label: 'Tasks', art: 'task', icon: 'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9', badge: 0 },
        { href: '/marketplace', label: 'Market', art: 'market', icon: 'M3 7h18l-2 13H5L3 7zM8 7a4 4 0 0 1 8 0', badge: 0 },
        { href: '/wallet', label: 'Wallet', art: 'wallet', icon: 'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7zm14 5h2', badge: 0 },
      ]
    : vendor
      ? [
          { href: '/vendor', label: 'Console', art: 'store', icon: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z', badge: 0 },
          { href: '/vendor/queue', label: 'Queue', art: 'clock', icon: 'M4 6h16M4 12h16M4 18h10', badge: 0 },
          { href: '/vendor/menu', label: 'Menu', art: 'food', icon: 'M4 4h16v16H4zM8 8h8M8 12h8M8 16h5', badge: 0 },
          { href: '/messages', label: 'Inbox', art: 'bell', icon: 'M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z', badge: unread },
          { href: '/vendor/settlements', label: 'Earnings', art: 'cash', icon: 'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7zm14 5h2', badge: 0 },
        ]
      : [
          { href: '/admin', label: 'Overview', art: 'chart', icon: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z', badge: 0 },
          { href: '/admin/verification', label: 'Verify', art: 'graduation', icon: 'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9', badge: 0 },
          { href: '/admin/events', label: 'Events', art: 'calendar', icon: 'M4 5h16v16H4zM8 3v4M16 3v4M4 10h16', badge: 0 },
          { href: '/messages', label: 'Inbox', art: 'bell', icon: 'M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z', badge: unread },
          { href: '/admin/reports', label: 'Reports', art: 'chart', icon: 'M4 20V10M10 20V4M16 20v-7M22 20H2', badge: 0 },
        ];

  // Store type and permissions vary by role (xerox vs canteen, campus vs platform admin),
  // so keep only destinations the route guard actually allows, then backfill from the sidebar.
  const tabs = preferred.filter(t => canVisit(me, t.href));
  for (const n of items) {
    if (tabs.length >= 5) break;
    if (tabs.some(t => t.href === n.href)) continue;
    tabs.push({ href: n.href, label: n.label, art: navArt(n.href), icon: 'M12 5v14M5 12h14', badge: n.href === '/messages' ? unread : 0 });
  }

  return (
    <div className="min-h-screen md:grid md:grid-cols-[260px_minmax(0,1fr)]">
      <a
        href="#kart-main"
        className="sr-only z-50 rounded-xl bg-brand-900 px-4 py-2 text-sm font-bold text-cream-50 focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to content
      </a>
      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 z-20 bg-brand-950/60 backdrop-blur-sm md:hidden"
          onClick={() => setOpen(false)}
          aria-hidden
        />
      )}

      {/* ── Sidebar ─────────────────────────────────────────────────────── */}
      <aside
        aria-label="Main navigation"
        className={cx(
          'fixed inset-y-0 left-0 z-30 flex w-[260px] flex-col overflow-y-auto',
          'bg-brand-900 text-cream-200 transition-transform duration-300 ease-out',
          'md:sticky md:top-0 md:h-screen md:translate-x-0',
          open ? 'translate-x-0 shadow-2xl' : '-translate-x-full',
        )}
      >
        {/* Logo */}
        <div className="px-4 pt-5 pb-3">
          <Link href={homeFor(me)} className="flex items-center gap-2.5 group">
            <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-gold-500 text-xl font-extrabold text-brand-950 shadow-sm transition-transform group-hover:scale-105">
              K
            </span>
            <div>
              <span className="font-display text-2xl font-extrabold tracking-tighter text-cream-50">KART</span>
              <small className="block font-sans text-[9px] font-bold tracking-[2px] uppercase text-brand-200 -mt-0.5">Campus, Connected</small>
            </div>
          </Link>
        </div>

        {/* Demo mode indicator */}
        {mode === 'demo' && (
          <div className="mx-4 mb-3 rounded-xl border border-brand-700 bg-brand-800/50 px-3 py-2 text-[10px] font-bold text-brand-200">
            <span className="text-gold-400">◉ Demo</span> · KC has no monetary value
          </div>
        )}

        {/* Nav groups */}
        <nav className="flex-1 overflow-y-auto px-3 pb-3" aria-label="Site navigation">
          {SECTION_ORDER.map(section => {
            const group = items.filter(i => i.section === section);
            if (!group.length) return null;
            const sectionLabel = section === 'Store' ? store?.name ?? 'Store' : section;
            return (
              <div key={section} className="mb-1">
                <div className="flex items-center gap-1.5 px-3 py-2 text-[9px] font-bold uppercase tracking-[2px] text-brand-200/60">
                  <span aria-hidden>{SECTION_ICONS[section]}</span>
                  {sectionLabel}
                </div>
                <div className="grid gap-0.5">
                  {group.map(item => {
                    const active = path === item.href || (item.href !== '/vendor' && path.startsWith(item.href + '/'));
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        aria-current={active ? 'page' : undefined}
                        className={cx(
                          'flex items-center gap-3 rounded-xl px-3 py-2.5 text-[12px] font-semibold transition-colors duration-150',
                          active
                            ? 'bg-gold-500 text-brand-950 shadow-sm font-bold'
                            : 'text-cream-200 hover:bg-brand-800 hover:text-cream-50',
                        )}
                      >
                        <span className="grid w-5 flex-none place-items-center" aria-hidden>
                          {navArt(item.href)
                            ? <Icon3D name={navArt(item.href)!} size={17} />
                            : <span className="text-sm">{item.icon}</span>}
                        </span>
                        <span className="truncate">{item.label}</span>
                        {item.href === '/messages' && unread > 0 && (
                          <span className="ml-auto rounded-full bg-gold-500 px-1.5 py-0.5 text-[9px] font-bold text-brand-950">
                            {unread > 9 ? '9+' : unread}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Fade hints that the nav continues; prevents a visually cut-off row */}
        <div aria-hidden className="pointer-events-none -mt-8 h-8 flex-none bg-gradient-to-t from-brand-900 to-transparent" />

        {/* User footer */}
        <div className="border-t border-brand-800 px-3 py-3">
          <div className="flex items-center gap-3 rounded-xl px-2 py-2">
            <div className="h-9 w-9 flex-none rounded-full overflow-hidden border border-brand-700">
              <ItemImage name={me.name} type="user" className="w-full h-full" />
            </div>
            <div className="min-w-0 flex-1">
              <b className="block truncate text-xs text-cream-50">{me.name}</b>
              <span className="text-[10px] text-brand-200">{role}{me.providerEnabled ? ' · Provider' : ''}</span>
            </div>
          </div>

          {/* Demo user switcher */}
          {mode === 'demo' && (
            <div className="mt-2">
              <label className="sr-only" htmlFor="demo-user">Switch demo user</label>
              <select
                id="demo-user"
                value={me.id}
                onChange={e => { signIn(e.target.value); router.push(homeFor(k.user(e.target.value)!)); }}
                className="w-full rounded-xl border border-brand-700 bg-brand-800 px-3 py-2 text-[11px] font-medium text-cream-200 focus:border-gold-500 focus:outline-none"
              >
                {(['student', 'vendor', 'campus_admin', 'platform_admin'] as Role[]).map(r => (
                  <optgroup key={r} label={ROLE_LABEL[r]}>
                    {k.db.users.filter(u => u.roles[0] === r).map(u => (
                      <option key={u.id} value={u.id}>{u.name}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          )}

          <button
            onClick={() => { signOut(); router.push('/login'); }}
            className="mt-2 w-full rounded-xl border border-brand-700 px-3 py-2 text-xs font-bold text-brand-200 transition-colors hover:bg-brand-800 hover:text-cream-50"
          >
            Sign out
          </button>
        </div>
      </aside>

      {/* ── Main content ──────────────────────────────────────────────── */}
      <div className="min-w-0 flex flex-col">
        {/* Top header */}
        <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b border-line bg-surface/95 px-4 backdrop-blur-sm md:h-16 md:px-8">
          {/* Mobile menu button */}
          <button
            aria-label="Open navigation menu"
            onClick={() => setOpen(true)}
            className="grid h-9 w-9 place-items-center rounded-xl border border-line text-ink transition-colors hover:bg-surface-2 md:hidden"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          {/* Campus + role chips */}
          <div className="hidden items-center gap-2 sm:flex">
            <span className="flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-[11px] font-medium text-muted">
              <span aria-hidden>📍</span> Main Campus
            </span>
            <span className="rounded-full bg-brand-50 border border-brand-100 px-3 py-1.5 text-[11px] font-bold text-brand-800">
              {role}
            </span>
          </div>

          {/* Global search */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search KART"
            className="ml-1 flex h-9 min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 text-left text-[11px] text-muted transition-colors hover:border-brand-200 hover:bg-surface md:ml-3 md:max-w-md"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
              <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" />
            </svg>
            <span className="hidden truncate sm:inline">Search food, print, tasks, listings…</span>
            <span className="truncate sm:hidden">Search</span>
            <kbd className="ml-auto hidden rounded border border-line bg-surface px-1.5 py-0.5 text-[9px] font-bold sm:inline">⌘K</kbd>
          </button>

          {/* Right controls */}
          <div className="ml-auto flex items-center gap-2">
            {/* Wallet chip */}
            {(me.roles.includes('student') || me.roles.includes('vendor')) && (
              <Link
                href={me.roles.includes('vendor') ? '/vendor/settlements' : '/wallet'}
                className="hidden items-center gap-1.5 rounded-full border border-line bg-surface-2 px-3 py-1.5 text-[11px] font-bold text-brand-900 transition-colors hover:bg-brand-50 sm:flex"
              >
                <span className="text-gold-600" aria-hidden>◉</span>
                {me.roles.includes('vendor')
                  ? `${kc(k.ledger.balance(`VENDOR_PAYABLE:${me.id}`))}`
                  : `${kc(k.balance(me.id))}`}
                <span className="text-[8px] font-black text-muted">DEMO</span>
              </Link>
            )}

            {/* Cart */}
            {me.roles.includes('student') && (
              <button
                onClick={() => cart.setOpen(true)}
                aria-label={cart.count ? `Open cart, ${cart.count} items` : 'Open cart'}
                className="relative grid h-9 w-9 place-items-center rounded-xl border border-line bg-surface transition-colors hover:bg-surface-2"
              >
                <Icon3D name="cart" size={18} />
                {cart.count > 0 && (
                  <Bump value={cart.count} className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold-500 px-1 text-[9px] font-extrabold text-brand-950">
                    {cart.count > 9 ? '9+' : cart.count}
                  </Bump>
                )}
              </button>
            )}

            {/* Notifications */}
            <Link
              href="/notifications"
              aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
              className="relative grid h-9 w-9 place-items-center rounded-xl border border-line bg-surface transition-colors hover:bg-surface-2"
            >
              <Icon3D name="bell" size={18} />
              {unread > 0 && (
                <Bump value={unread} className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold-500 px-1 text-[9px] font-extrabold text-brand-950">
                  {unread > 9 ? '9+' : unread}
                </Bump>
              )}
            </Link>

            {/* Sign out (desktop) */}
            <div className="hidden sm:block">
              <Button variant="ghost" size="sm" onClick={() => { signOut(); router.push('/login'); }}>
                Sign out
              </Button>
            </div>
          </div>
        </header>

        {/* Demo notice */}
        {mode === 'demo' && (
          <div className="border-b border-gold-100 bg-gold-50 px-4 py-2 text-center text-[11px] text-gold-700 md:px-8">
            <span className="font-bold">Demo mode</span>
            <span className="hidden sm:inline"> · Role switching is for exploring only. KC is simulated and has no monetary value.</span>
            <span className="sm:hidden"> · KC is simulated</span>{' '}
            <button
              onClick={() => { if (confirm('Reset all demo data in this browser?')) reset(); }}
              className="font-extrabold underline hover:no-underline"
            >
              Reset
            </button>
          </div>
        )}

        {/* Page content */}
        <main id="kart-main" key={path} className="flex-1 mx-auto w-full max-w-[1500px] px-4 pb-24 pt-6 md:px-10 md:pb-16 md:pt-8">
          <PageTransition>
            {allowed ? children : (
              <Empty icon="🔒" title="Access denied">
                <p>Your role ({role}) can&apos;t open this area.</p>
                <Link className="mt-3 inline-block font-bold text-brand-800 underline" href={homeFor(me)}>Go to your home</Link>
              </Empty>
            )}
          </PageTransition>
        </main>
      </div>

      {/* Mobile tab bar */}
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <div className="grid" style={{ gridTemplateColumns: `repeat(${Math.max(tabs.length, 1)}, minmax(0, 1fr))` }}>
          {tabs.map(t => {
            const active = path === t.href || (t.href !== '/admin' && t.href !== '/vendor' && path.startsWith(t.href + '/'));
            return (
              <Link
                key={t.href + t.label}
                href={t.href}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  'relative flex flex-col items-center gap-1 py-2.5 text-[9px] font-bold transition-colors',
                  active ? 'text-brand-900' : 'text-muted hover:text-brand-800',
                )}
              >
                <span className="relative grid h-7 w-10 place-items-center rounded-lg">
                  {active && (
                    <motion.span
                      layoutId="tab-active"
                      className="absolute inset-0 rounded-lg bg-brand-50"
                      transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }}
                    />
                  )}
                  <span className="relative z-10">
                    {t.art
                      ? <Icon3D name={t.art} size={20} className={active ? '' : 'opacity-80'} />
                      : (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.4 : 1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <path d={t.icon} />
                        </svg>
                      )}
                  </span>
                </span>
                <span className="w-full truncate text-center">{t.label}</span>
                {t.badge > 0 && (
                  <Bump value={t.badge} className="absolute right-[22%] top-1.5 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-gold-500 px-1 text-[8px] font-extrabold text-brand-950">
                    {t.badge > 9 ? '9+' : t.badge}
                  </Bump>
                )}
              </Link>
            );
          })}
        </div>
      </nav>

      {searchOpen && <GlobalSearch onClose={() => setSearchOpen(false)} />}
    </div>
  );
}
