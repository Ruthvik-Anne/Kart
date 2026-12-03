'use client';
import { useEffect, useState } from 'react';
import { cx } from './ui';

type Kind = 'product' | 'store' | 'user' | 'task' | 'listing' | 'event' | 'hero';

// Images are self-hosted in /public/img so the prototype never depends on a third-party CDN.
// Sources and licences are listed in public/img/CREDITS.md.
const MATCHERS: Record<Exclude<Kind, 'user'>, [RegExp, string][]> = {
  product: [
    [/dosa|combo/, '/img/dosa.jpg'],
    [/coffee|cold brew|latte/, '/img/cold-coffee.jpg'],
    [/rice|bowl|paneer|curry/, '/img/rice-bowl.jpg'],
    [/sandwich|toast/, '/img/sandwich.jpg'],
    [/drawing|kit|geometry/, '/img/stationery.jpg'],
    [/record|book|notebook/, '/img/textbook.jpg'],
    [/calculator/, '/img/calculator.jpg'],
  ],
  store: [
    [/bites|canteen|cafe|kitchen/, '/img/canteen.jpg'],
    [/green|plate/, '/img/green-canteen.jpg'],
    [/xerox|print|copy/, '/img/xerox.jpg'],
    [/scholar|stationery|supply/, '/img/stationery.jpg'],
  ],
  listing: [
    [/textbook|book|structure|record/, '/img/textbook.jpg'],
    [/cycle|bike|bicycle/, '/img/bicycle.jpg'],
    [/calculator/, '/img/calculator.jpg'],
    [/lamp|furniture|chair|desk/, '/img/stationery.jpg'],
  ],
  event: [
    [/hack|sprint|code/, '/img/hackathon.jpg'],
    [/design|portfolio|art/, '/img/design-event.jpg'],
    [/founder|startup|talk/, '/img/founders.jpg'],
    [/music|mic|concert|night/, '/img/music.jpg'],
  ],
  task: [
    [/digital|design|code|website/, '/img/hackathon.jpg'],
    [/academic|proofread|tutor|assignment|notes/, '/img/textbook.jpg'],
    [/pickup|delivery|collect|printout/, '/img/campus.jpg'],
  ],
  hero: [[/.*/, '/img/campus.jpg']],
};

const FALLBACK_ICON: Record<Kind, string> = {
  product: '🛍️',
  store: '🏪',
  user: '👤',
  task: '⚡',
  listing: '📦',
  event: '🎟️',
  hero: '🏫',
};

/** Resolve a stable local image for a named item. Users get generated initials instead. */
export function getImageUrl(name: string, type: Kind): string | null {
  if (type === 'user') return null;
  const n = name.toLowerCase();
  const hit = MATCHERS[type].find(([re]) => re.test(n));
  if (hit) return hit[1];
  return type === 'event' || type === 'task' || type === 'hero' ? '/img/campus.jpg' : '/img/stationery.jpg';
}

const AVATAR_TONES = [
  'bg-brand-900 text-cream-50',
  'bg-gold-500 text-brand-950',
  'bg-brand-700 text-cream-50',
  'bg-cream-300 text-brand-900',
  'bg-info-700 text-white',
];

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0][0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] ?? '' : parts[0][1] ?? '';
  return (first + last).toUpperCase();
}

function toneFor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_TONES[h % AVATAR_TONES.length];
}

export function ItemImage({
  name, type, className, icon,
}: {
  name: string; type: Kind; className?: string; icon?: string;
}) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const src = getImageUrl(name, type);

  // A reused instance (catalogue re-render, next product page) must not keep the previous
  // item's success or failure state.
  useEffect(() => { setLoaded(false); setFailed(false); }, [src]);

  if (type === 'user') {
    return (
      <div
        className={cx('grid place-items-center overflow-hidden font-display text-sm font-extrabold', toneFor(name), className)}
        role="img"
        aria-label={name}
        title={name}
      >
        <span aria-hidden>{initialsOf(name)}</span>
      </div>
    );
  }

  return (
    <div className={cx('relative overflow-hidden bg-brand-100', className)}>
      {src && !failed ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={src}
          alt={name}
          className={cx(
            'absolute inset-0 h-full w-full object-cover transition-opacity duration-300',
            loaded ? 'opacity-100' : 'opacity-0',
          )}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-brand-100 via-cream-100 to-gold-100" role="img" aria-label={name}>
          <span className="text-3xl drop-shadow-sm" aria-hidden>{icon ?? FALLBACK_ICON[type]}</span>
        </div>
      )}
    </div>
  );
}
