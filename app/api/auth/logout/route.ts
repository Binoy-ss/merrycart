import { NextResponse } from 'next/server';
import { clearSession } from '@/lib/session';
import { sameOrigin } from '@/lib/request';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  clearSession();
  return NextResponse.redirect(new URL('/', req.url), 303);
}
