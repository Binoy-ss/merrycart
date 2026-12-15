import { createHash, timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/supabase/admin';
import { assertSessionSecretConfigured, createSession } from '@/lib/session';
import { normalizePhone } from '@/lib/utils';
import { sameOrigin } from '@/lib/request';
import { allowAdminLogin } from '@/lib/admin-login-limit';

export const dynamic = 'force-dynamic';

const schema = z.object({
  username: z.string().trim().min(1).max(20),
  password: z.string().min(1).max(256),
});

function matchesSecret(candidate: string, expected: string) {
  const candidateHash = createHash('sha256').update(candidate).digest();
  const expectedHash = createHash('sha256').update(expected).digest();
  return timingSafeEqual(candidateHash, expectedHash);
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Enter your username and password.' }, { status: 400 });

  const expectedUsername = process.env.ADMIN_USERNAME;
  const expectedPassword = process.env.ADMIN_PASSWORD;
  if (!expectedUsername || !expectedPassword) {
    return NextResponse.json({ error: 'Admin sign-in is not configured.' }, { status: 503 });
  }

  try {
    assertSessionSecretConfigured();
  } catch (error) {
    console.error('[admin-login] Session configuration error:', error);
    return NextResponse.json({ error: 'Admin sign-in is not configured.' }, { status: 503 });
  }

  try {
    if (!(await allowAdminLogin())) {
      return NextResponse.json({ error: 'Too many sign-in attempts. Please try again later.' }, { status: 429 });
    }
  } catch (error) {
    console.error('[admin-login] Could not check sign-in limit:', error);
    return NextResponse.json({ error: 'Admin sign-in is temporarily unavailable.' }, { status: 503 });
  }

  const usernameMatches = matchesSecret(parsed.data.username, expectedUsername);
  const passwordMatches = matchesSecret(parsed.data.password, expectedPassword);
  if (!usernameMatches || !passwordMatches) {
    return NextResponse.json({ error: 'Incorrect username or password.' }, { status: 401 });
  }

  const phone = normalizePhone(expectedUsername);
  if (!phone) {
    console.error('[admin-login] ADMIN_USERNAME must be a valid 10-digit Indian mobile number.');
    return NextResponse.json({ error: 'Admin sign-in is misconfigured.' }, { status: 500 });
  }

  const supabase = db();
  const { data: allowlistedAdmin, error: allowlistError } = await supabase
    .from('admin_allowlist')
    .select('phone')
    .eq('phone', phone)
    .maybeSingle();

  if (allowlistError) {
    console.error('[admin-login] Could not verify admin allowlist:', allowlistError);
    return NextResponse.json({ error: 'Could not sign in. Please try again.' }, { status: 500 });
  }
  if (!allowlistedAdmin) {
    return NextResponse.json({ error: 'This account is not authorized for the admin area.' }, { status: 403 });
  }

  const { data: user, error: userError } = await supabase
    .from('users')
    .upsert({ phone }, { onConflict: 'phone' })
    .select('id, phone')
    .single();

  if (userError || !user) {
    console.error('[admin-login] Could not load admin user:', userError);
    return NextResponse.json({ error: 'Could not sign in. Please try again.' }, { status: 500 });
  }

  await createSession({ uid: user.id, phone: user.phone, adminPassword: true }, 7);
  return NextResponse.json({ ok: true });
}
