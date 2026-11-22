import 'server-only';
import { NextResponse } from 'next/server';
import type { User } from '@/rbac/policy';
import { currentUser } from './auth';

export const serverMode = () => Boolean(process.env.DATABASE_URL);
export const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/** True only for a JSON request body; used by mutating endpoints. */
export function jsonRequest(req: Request): boolean {
  return (req.headers.get('content-type') ?? '').split(';')[0].trim() === 'application/json';
}

/**
 * Reject cross-site writes. Fetch Metadata is checked first (it also covers same-site
 * subdomains), then Origin against Host. A missing Origin is allowed because non-browser
 * clients still need a session cookie, and browsers do send Origin on cross-site POSTs.
 */
export function sameOrigin(req: Request): boolean {
  const site = req.headers.get('sec-fetch-site');
  if (site === 'cross-site' || site === 'same-site') return false;
  const origin = req.headers.get('origin');
  if (!origin) return true;
  if (origin === 'null') return false;
  try { return new URL(origin).host === (req.headers.get('host') ?? new URL(req.url).host); } catch { return false; }
}

export async function guard(req: Request): Promise<{ user: User } | { response: NextResponse }> {
  if (!serverMode()) return { response: json({ ok: false, error: 'Server mode is not enabled.' }, 404) };
  if (req.method !== 'GET' && (!jsonRequest(req) || !sameOrigin(req))) return { response: json({ ok: false, error: 'Bad request.' }, 400) };
  const user = await currentUser();
  if (!user) return { response: json({ ok: false, error: 'Please sign in.' }, 401) };
  return { user };
}

export async function body(req: Request): Promise<Record<string, unknown>> {
  try {
    const text = await req.text();
    if (text.length > 200_000) return {};
    const v = JSON.parse(text);
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch { return {}; }
}
