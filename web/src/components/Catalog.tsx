'use client';
import Link from 'next/link';
import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useKart } from '@/mock/StoreProvider';
import { useCart } from '@/components/CartProvider';
import { StarRating } from '@/components/StarRating';
import { Badge, Button, Empty, PageHead, inputCls, kc, Tabs, cx } from '@/components/ui';
import { ItemImage } from '@/components/ItemImage';
import { Art } from '@/components/Icon3D';
import { Stagger, StaggerItem } from '@/components/motion';

export function WishButton({ productId, large }: { productId: string; large?: boolean }) {
  const { k, me, act } = useKart();
  const reduce = useReducedMotion();
  if (!me) return null;
  const on = k.isWished(me.id, productId);
  return (
    <motion.button
      type="button"
      aria-pressed={on}
      aria-label={on ? 'Remove from wishlist' : 'Save to wishlist'}
      whileTap={reduce ? undefined : { scale: 0.82 }}
      animate={reduce || !on ? undefined : { scale: [1, 1.22, 1] }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      onClick={() => act(kart => kart.toggleWishlist(me, productId), on ? 'Removed from wishlist' : 'Saved ♥')}
      className={cx(
        'grid place-items-center rounded-xl border transition-colors duration-150',
        large ? 'h-10 w-10 text-xl' : 'h-8 w-8 text-base',
        on
          ? 'border-red-300 bg-red-50 text-red-500 hover:bg-red-100'
          : 'border-line bg-surface text-muted hover:border-red-300 hover:text-red-400',
      )}
    >
      {on ? '♥' : '♡'}
    </motion.button>
  );
}

export function Catalog({ category, kicker, title, sub }: { category: 'food' | 'shop'; kicker: string; title: string; sub: string }) {
  const { k, me } = useKart();
  const cart = useCart();
  const [storeId, setStoreId] = useState('all');
  const [query, setQuery] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [budget, setBudget] = useState<'all' | 'under100'>('all');

  const stores = k.db.stores.filter(s => k.db.products.some(p => p.storeId === s.id && p.category === category));
  const products = k.db.products.filter(p =>
    p.category === category &&
    (storeId === 'all' || p.storeId === storeId) &&
    (!vegOnly || p.veg) &&
    (budget === 'all' || p.price <= 100) &&
    `${p.name} ${p.desc}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const cartTotal = cart.lines.reduce((sum, l) => {
    const p = k.db.products.find(x => x.id === l.productId);
    return sum + (p ? p.price * l.qty : 0);
  }, 0);
  const filtering = vegOnly || budget !== 'all' || query.trim().length > 0;

  return (
    <>
      <PageHead
        kicker={kicker}
        title={title}
        sub={sub}
        action={
          <Button
            onClick={() => cart.setOpen(true)}
            variant={cart.count > 0 ? 'gold' : 'secondary'}
            icon={
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" />
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
              </svg>
            }
          >
            Cart {cart.count > 0 && `(${cart.count})`}
          </Button>
        }
      />

      {/* Filters */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Tabs
          pill
          tabs={[{ id: 'all', label: 'All stores' }, ...stores.map(s => ({ id: s.id, label: s.name }))]}
          value={storeId}
          onChange={setStoreId}
        />
        <div className="relative">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
            <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" />
          </svg>
          <input
            aria-label="Search products"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search…"
            className={`${inputCls} pl-8 max-w-[14rem]`}
          />
        </div>
      </div>

      {/* Quick filters — intent-first browsing, not endless scrolling */}
      {category === 'food' && (
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Filter</span>
          <button
            type="button"
            aria-pressed={vegOnly}
            onClick={() => setVegOnly(v => !v)}
            className={cx(
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors',
              vegOnly ? 'border-brand-700 bg-brand-50 text-brand-900' : 'border-line bg-surface text-muted hover:border-brand-200',
            )}
          >
            <span aria-hidden className="grid h-3.5 w-3.5 place-items-center rounded-[2px] border-[1.5px] border-success-700 p-[2px]"><span className="h-full w-full rounded-full bg-success-700" /></span>
            Veg only
          </button>
          <button
            type="button"
            aria-pressed={budget === 'under100'}
            onClick={() => setBudget(b => (b === 'under100' ? 'all' : 'under100'))}
            className={cx(
              'rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors',
              budget === 'under100' ? 'border-brand-700 bg-brand-50 text-brand-900' : 'border-line bg-surface text-muted hover:border-brand-200',
            )}
          >
            Under 100 KC
          </button>
          <span className="ml-auto text-[11px] text-muted" aria-live="polite">
            {products.length} {products.length === 1 ? 'item' : 'items'}
          </span>
        </div>
      )}

      {products.length === 0
        ? (
          <Empty art="search" title="Nothing matches those filters">
            <p>Try a different store or search term{filtering ? ', or clear the filters' : ''}.</p>
            {filtering && (
              <button
                type="button"
                onClick={() => { setVegOnly(false); setBudget('all'); setQuery(''); }}
                className="mt-3 inline-block font-bold text-brand-800 underline"
              >
                Clear filters
              </button>
            )}
          </Empty>
        )
        : (
          <Stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {products.map(p => {
              const store = k.store(p.storeId)!;
              const inCart = cart.qtyOf(p.id);
              const out = p.stock <= 0 || !store.open;
              const rating = k.productRating(p.id);
              const storeRating = k.storeRating(store.id);
              const discount = p.mrp && p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0;

              return (
                <StaggerItem key={p.id} className="h-full">
                  <article className="group h-full overflow-hidden rounded-2xl border border-line bg-surface transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-brand-200">
                  {/* Product image area */}
                  <Link
                    href={`/product/${p.id}`}
                    aria-label={`View ${p.name}`}
                    className="group relative block h-40 overflow-hidden"
                  >
                    <ItemImage name={p.name} type="product" className="h-full w-full transition-transform duration-500 group-hover:scale-105" icon={p.icon} />
                    {discount > 0 && (
                      <span className="absolute top-2 left-2 rounded-full bg-gold-500 px-2 py-0.5 text-[9px] font-bold text-brand-950">
                        {discount}% off
                      </span>
                    )}
                    {!store.open && (
                      <div className="absolute inset-0 flex items-center justify-center bg-brand-950/40 backdrop-blur-sm">
                        <Badge tone="gray">Closed</Badge>
                      </div>
                    )}
                  </Link>

                  <div className="p-4">
                    {/* Store + stock */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-gold-600">
                        <span aria-hidden className={cx('h-1.5 w-1.5 rounded-full', store.open ? 'bg-success-700' : 'bg-muted-2')} />
                        {store.name}
                      </span>
                      <span className="flex items-center gap-2 text-[10px] text-muted">
                        {store.open ? <span className="text-success-700">Open</span> : <span>Closed</span>}
                        {storeRating.count > 0 && <span>★ {storeRating.average.toFixed(1)}</span>}
                      </span>
                    </div>

                    {/* Name */}
                    <h3 className="mt-1 flex items-start gap-1.5 font-display text-base font-bold leading-snug">
                      {p.category === 'food' && p.veg && (
                        <span
                          className="mt-1 grid h-3.5 w-3.5 flex-none place-items-center rounded-[2px] border-[1.5px] border-success-700 p-[2px]"
                          title="Vegetarian"
                          aria-label="Vegetarian"
                        >
                          <span aria-hidden className="h-full w-full rounded-full bg-success-700" />
                        </span>
                      )}
                      <Link href={`/product/${p.id}`} className="hover:text-brand-800 transition-colors">{p.name}</Link>
                    </h3>

                    {/* Description */}
                    <p className="mt-0.5 line-clamp-2 min-h-[2em] text-[11px] leading-snug text-muted">{p.desc}</p>

                    {/* Logistics — the thing students actually decide on */}
                    {p.category === 'food' && (
                      <p className="mt-1.5 flex items-center gap-1 text-[10px] font-medium text-muted">
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
                          <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
                        </svg>
                        {p.prepMins ? `Ready in ~${p.prepMins} min` : 'Made to order'} · Pickup
                      </p>
                    )}

                    {/* Rating */}
                    {rating.count > 0 && (
                      <div className="mt-1.5 flex items-center gap-1 text-[10px] text-muted">
                        <StarRating value={Math.round(rating.average)} />
                        <span>{rating.average.toFixed(1)} ({rating.count})</span>
                      </div>
                    )}

                    {/* Stock warning */}
                    {store.open && p.stock > 0 && p.stock <= 5 && (
                      <p className="mt-1 text-[10px] font-bold text-warning-700">Only {p.stock} left!</p>
                    )}

                    {/* Price + actions */}
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-display text-lg font-bold text-ink">{kc(p.price)}</span>
                        {p.mrp && p.mrp > p.price && (
                          <s className="ml-1.5 text-[11px] font-normal text-muted">{kc(p.mrp)}</s>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {me && <WishButton productId={p.id} />}
                        {inCart > 0
                          ? (
                            <div className="flex items-center gap-1 rounded-xl border border-brand-700 overflow-hidden">
                              <button
                                type="button"
                                aria-label={`Remove one ${p.name}`}
                                onClick={() => cart.setQty(p.id, inCart - 1)}
                                className="px-2.5 py-1.5 text-sm font-bold text-brand-900 hover:bg-brand-50 transition-colors"
                              >
                                −
                              </button>
                              <span className="min-w-[1.5rem] text-center text-xs font-bold text-brand-900">{inCart}</span>
                              <button
                                type="button"
                                aria-label={`Add another ${p.name}`}
                                disabled={inCart >= Math.min(p.stock, 50)}
                                onClick={() => cart.add(p.id)}
                                className="px-2.5 py-1.5 text-sm font-bold text-brand-900 hover:bg-brand-50 transition-colors disabled:opacity-40"
                              >
                                +
                              </button>
                            </div>
                          )
                          : (
                            <Button
                              size="sm"
                              disabled={out}
                              onClick={() => cart.add(p.id)}
                            >
                              {out ? 'Unavailable' : '+ Add'}
                            </Button>
                          )}
                      </div>
                    </div>
                  </div>
                </article>
                </StaggerItem>
              );
            })}
          </Stagger>
        )}

      {/* Mobile cart summary: always reachable with a thumb, no hunting for the header icon */}
      <AnimatePresence>
        {cart.count > 0 && (
          <motion.div
            className="fixed inset-x-0 bottom-[4.5rem] z-20 px-3 md:hidden"
            initial={{ y: 90, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 90, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
          >
            <button
              type="button"
              onClick={() => cart.setOpen(true)}
              className="flex w-full items-center gap-3 rounded-2xl bg-brand-900 px-4 py-3 text-left text-cream-50 shadow-xl active:bg-brand-950"
            >
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-gold-500 text-sm font-extrabold text-brand-950" aria-hidden>
                {cart.count}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-bold">
                  {cart.count} {cart.count === 1 ? 'item' : 'items'} in cart
                </span>
                <span className="block text-[10px] text-cream-200">Pickup from campus stores</span>
              </span>
              <span className="text-sm font-extrabold">{kc(cartTotal)}</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
                <path d="M9 18l6-6-6-6" />
              </svg>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
