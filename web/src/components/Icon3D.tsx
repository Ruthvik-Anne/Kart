'use client';
import { cx } from '@/components/ui';

/**
 * Icons8 artwork, self-hosted so the demo never calls a CDN at runtime.
 * Small glyphs come from the Fluent (Windows 11 Color) set, and the larger
 * scenes are 3D Fluency illustrations — one family, one look.
 * Sources and licences: web/public/img/CREDITS.md.
 */
const ICONS = {
  home: '/icons/home.png',
  food: '/icons/food.png',
  task: '/icons/task.png',
  market: '/icons/market.png',
  wallet: '/icons/wallet.png',
  bell: '/icons/bell.png',
  search: '/icons/search.png',
  cart: '/icons/cart.png',
  printer: '/icons/printer.png',
  ticket: '/icons/ticket.png',
  user: '/icons/user.png',
  settings: '/icons/settings.png',
  chart: '/icons/chart.png',
  scooter: '/icons/scooter.png',
  store: '/icons/store.png',
  star: '/icons/star.png',
  clock: '/icons/clock.png',
  calendar: '/icons/calendar.png',
  cash: '/icons/cash.png',
  graduation: '/icons/graduation.png',
} as const;

const ART = {
  books: '/art/books.webp',
  card: '/art/card.webp',
  checklist: '/art/checklist.webp',
  coffee: '/art/coffee.webp',
  courier: '/art/courier.webp',
  empty: '/art/empty.webp',
  foodDelivery: '/art/food-delivery.webp',
  food: '/art/food.webp',
  gift: '/art/gift.webp',
  handshake: '/art/handshake.webp',
  party: '/art/party.webp',
  printing: '/art/printing.webp',
  search: '/art/search.webp',
  shop: '/art/shop.webp',
  speaker: '/art/speaker.webp',
  wallet: '/art/wallet.webp',
  welcome: '/art/welcome.webp',
} as const;

export type Icon3DName = keyof typeof ICONS;
export type ArtName = keyof typeof ART;

export function Icon3D({ name, size = 20, className }: { name: Icon3DName; size?: number; className?: string }) {
  return (
    <img
      src={ICONS[name]}
      width={size}
      height={size}
      alt=""
      aria-hidden
      loading="lazy"
      decoding="async"
      className={cx('inline-block flex-none object-contain', className)}
      style={{ width: size, height: size }}
    />
  );
}

export function Art({ name, size = 160, className, alt = '' }: { name: ArtName; size?: number; className?: string; alt?: string }) {
  return (
    <img
      src={ART[name]}
      width={size}
      height={size}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      loading="lazy"
      decoding="async"
      className={cx('object-contain', className)}
      style={{ maxWidth: size }}
    />
  );
}

/** Sidebar / tab icon per route, so navigation reads the same everywhere. */
const NAV_ART: Record<string, Icon3DName> = {
  '/dashboard': 'home',
  '/food': 'food',
  '/wishlist': 'star',
  '/xerox': 'printer',
  '/shop': 'market',
  '/services': 'graduation',
  '/tasks': 'task',
  '/my-tasks': 'task',
  '/delivery': 'scooter',
  '/marketplace': 'market',
  '/events': 'ticket',
  '/orders': 'market',
  '/messages': 'bell',
  '/wallet': 'wallet',
  '/notifications': 'bell',
  '/settings': 'settings',
  '/provider': 'star',
  '/vendor': 'store',
  '/vendor/menu': 'food',
  '/vendor/inventory': 'market',
  '/vendor/queue': 'clock',
  '/vendor/print-queue': 'printer',
  '/vendor/pricing': 'cash',
  '/vendor/settlements': 'cash',
  '/admin': 'chart',
  '/admin/verification': 'graduation',
  '/admin/vendors': 'store',
  '/admin/events': 'calendar',
  '/admin/reports': 'chart',
  '/admin/disputes': 'task',
  '/admin/ledger': 'cash',
  '/admin/chain': 'task',
  '/admin/fraud': 'bell',
  '/admin/users': 'user',
  '/admin/fees': 'cash',
  '/admin/promos': 'ticket',
};

export const navArt = (href: string): Icon3DName | undefined => NAV_ART[href];
