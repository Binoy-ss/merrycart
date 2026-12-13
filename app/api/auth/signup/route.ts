import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/supabase/admin';
import { assertSessionSecretConfigured, createSession } from '@/lib/session';
import { normalizePhone } from '@/lib/utils';
import { sameOrigin } from '@/lib/request';

export const dynamic = 'force-dynamic';

const schema = z.object({
  phone: z.string().min(10).max(20),
  name: z.string().trim().max(80).optional().default(''),
});

/**
 * Quick sign-up without OTP. The resulting session is UNVERIFIED: it can place orders,
 * but cannot open the admin area, see order history or read the saved address.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Enter a valid mobile number.' }, { status: 400 });

  const phone = normalizePhone(parsed.data.phone);
  if (!phone) return NextResponse.json({ error: 'Enter a valid 10-digit Indian mobile number.' }, { status: 400 });

  assertSessionSecretConfigured();

  const supabase = db();
  const existing = await supabase.from('users').select('id, name').eq('phone', phone).maybeSingle();
  if (existing.error) return NextResponse.json({ error: 'Could not access your account.' }, { status: 500 });

  let id = existing.data?.id as string | undefined;
  if (!id) {
    const created = await supabase.from('users').insert({ phone, name: parsed.data.name || null }).select('id').single();
    if (created.error) return NextResponse.json({ error: 'Could not create your account.' }, { status: 500 });
    id = created.data.id as string;
  } else if (!existing.data?.name && parsed.data.name) {
    // never overwrite details of an existing account from an unverified sign-up
    await supabase.from('users').update({ name: parsed.data.name }).eq('id', id);
  }

  await createSession({ uid: id, phone, verified: false }, 30);
  return NextResponse.json({ ok: true });
}
