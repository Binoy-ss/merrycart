import { NextResponse } from 'next/server';
import { z } from 'zod';
import { setAgeVerified } from '@/lib/session';
import { sameOrigin } from '@/lib/request';
import { legalAge } from '@/lib/age';

export const dynamic = 'force-dynamic';

const schema = z.object({ dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Please enter your date of birth.' }, { status: 400 });

  const dob = new Date(parsed.data.dob + 'T00:00:00Z');
  const now = new Date();
  if (isNaN(dob.getTime()) || dob > now) return NextResponse.json({ error: 'Please enter a valid date of birth.' }, { status: 400 });

  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const beforeBirthday =
    now.getUTCMonth() < dob.getUTCMonth() ||
    (now.getUTCMonth() === dob.getUTCMonth() && now.getUTCDate() < dob.getUTCDate());
  if (beforeBirthday) age -= 1;

  if (age < legalAge()) {
    return NextResponse.json(
      { error: `Sorry, wine can only be viewed and ordered by customers aged ${legalAge()} or older.` },
      { status: 403 },
    );
  }
  setAgeVerified(); // only a yes/no flag is kept, the date of birth is never stored
  return NextResponse.json({ ok: true });
}
