import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/session';
import { sameOrigin } from '@/lib/request';
import { db } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

const schema = z.object({
  name: z.string().trim().max(80).optional().default(''),
  address: z.string().trim().max(500).optional().default(''),
});

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const session = await getSession();
  if (!session?.verified) return NextResponse.json({ error: 'Please log in with OTP.' }, { status: 401 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Please check the details you entered.' }, { status: 400 });

  const patch: Record<string, string> = {};
  if (parsed.data.name) patch.name = parsed.data.name;
  if (parsed.data.address) patch.address = parsed.data.address;
  if (Object.keys(patch).length) {
    const { error } = await db().from('users').update(patch).eq('id', session.uid);
    if (error) return NextResponse.json({ error: 'Could not save your details.' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
