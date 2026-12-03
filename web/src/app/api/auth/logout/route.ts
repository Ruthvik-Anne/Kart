import { NextRequest, NextResponse } from 'next/server';
import { signOut } from '@/server/auth';
import { sameOrigin } from '@/server/http';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Bad request.' }, { status: 400 });
  try {
    await signOut();
  } catch (error) {
    console.error('[auth] logout failed:', error instanceof Error ? error.message : error);
  }
  return NextResponse.json({ ok: true });
}
