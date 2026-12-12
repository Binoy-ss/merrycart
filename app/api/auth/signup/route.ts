import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/supabase/admin';
import { createSession } from '@/lib/session';
import { normalizePhone } from '@/lib/utils';
import { sameOrigin } from '@/lib/request';

export const dynamic = 'force-dynamic';

const schema = z.object({
  phone: z.string().min(10).max(20),
  name: z.string().trim().max(80).optional().default(''),
});

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Enter a valid mobile number.' }, { status: 400 });

  const phone = normalizePhone(parsed.data.phone);
  if (!phone) return NextResponse.json({ error: 'Enter a valid 10-digit Indian mobile number.' }, { status: 400 });

  const supabase = db();
  const existing = await supabase.from('users').select('*').eq('phone', phone).maybeSingle();
  if (existing.error) return NextResponse.json({ error: 'Could not access your account.' }, { status: 500 });

  let user = existing.data;
  if (user) {
    if (parsed.data.name) {
      const updated = await supabase.from('users').update({ name: parsed.data.name }).eq('id', user.id).select('*').single();
      if (updated.error) return NextResponse.json({ error: 'Could not save your details.' }, { status: 500 });
      user = updated.data;
    }
  } else {
    const created = await supabase
      .from('users')
      .insert({ phone, name: parsed.data.name || null, role: 'customer' })
      .select('*')
      .single();
    if (created.error) return NextResponse.json({ error: 'Could not create your account.' }, { status: 500 });
    user = created.data;
  }

  await createSession({ uid: user.id, phone: user.phone }, 30);
  return NextResponse.json({ ok: true });
}
