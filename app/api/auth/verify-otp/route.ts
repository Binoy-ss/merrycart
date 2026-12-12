import { NextResponse } from 'next/server';
import { z } from 'zod';
import { normalizePhone } from '@/lib/utils';
import { sameOrigin } from '@/lib/request';
import { OtpError, verifyOtp } from '@/lib/otp';
import { createSession } from '@/lib/session';
import { db } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

const schema = z.object({
  phone: z.string().min(10).max(20),
  code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code'),
  purpose: z.enum(['customer', 'admin']).default('customer'),
});

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Enter the 6-digit code.' }, { status: 400 });
  const phone = normalizePhone(parsed.data.phone);
  if (!phone) return NextResponse.json({ error: 'Invalid phone number.' }, { status: 400 });

  try {
    const { user, isNew } = await verifyOtp(phone, parsed.data.code, parsed.data.purpose);

    let isAdmin = false;
    if (parsed.data.purpose === 'admin') {
      const { data } = await db().from('admin_allowlist').select('role').eq('phone', phone).maybeSingle();
      if (!data) return NextResponse.json({ error: 'This number is not authorised for the admin area.' }, { status: 403 });
      isAdmin = true;
    }

    await createSession({ uid: user.id, phone: user.phone, verified: true }, isAdmin ? 7 : 30);
    return NextResponse.json({ ok: true, isNew, needsProfile: !user.name });
  } catch (e) {
    if (e instanceof OtpError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error('[verify-otp]', e);
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
