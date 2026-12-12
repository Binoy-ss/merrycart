import { NextResponse } from 'next/server';
import { z } from 'zod';
import { normalizePhone } from '@/lib/utils';
import { clientIp, sameOrigin } from '@/lib/request';
import { OtpError, sendOtp } from '@/lib/otp';

export const dynamic = 'force-dynamic';

const schema = z.object({
  phone: z.string().min(10).max(20),
  purpose: z.enum(['customer', 'admin']).default('customer'),
});

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Enter a valid 10-digit mobile number.' }, { status: 400 });

  const phone = normalizePhone(parsed.data.phone);
  if (!phone) return NextResponse.json({ error: 'Enter a valid 10-digit Indian mobile number.' }, { status: 400 });

  try {
    const result = await sendOtp(phone, clientIp(req), parsed.data.purpose);
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    if (e instanceof OtpError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error('[send-otp]', e);
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
