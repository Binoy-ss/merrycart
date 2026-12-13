import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

export const SESSION_COOKIE = 'ccw_session';
export const AGE_COOKIE = 'ccw_age';

/** `verified` is true only when the phone number was proven with an OTP. */
export type Session = { uid: string; phone: string; verified: boolean; adminPassword?: boolean };

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET must be set to a random string of 32+ characters.');
  return new TextEncoder().encode(s);
}

export function assertSessionSecretConfigured() {
  secret();
}

const secure = () => process.env.NODE_ENV === 'production';

/** Creates a signed JWT and stores it in a secure httpOnly cookie. */
export async function createSession(session: Session, days = 30) {
  const token = await new SignJWT({ phone: session.phone, v: session.verified, ap: session.adminPassword === true })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(session.uid)
    .setIssuedAt()
    .setExpirationTime(`${days}d`)
    .sign(secret());
  cookies().set(SESSION_COOKIE, token, { httpOnly: true, secure: secure(), sameSite: 'lax', path: '/', maxAge: days * 86400 });
}

export async function getSession(): Promise<Session | null> {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ['HS256'] });
    if (!payload.sub || typeof payload.phone !== 'string') return null;
    return {
      uid: payload.sub,
      phone: payload.phone,
      verified: payload.v === true,
      adminPassword: payload.ap === true,
    };
  } catch {
    return null;
  }
}

export function clearSession() {
  cookies().set(SESSION_COOKIE, '', { httpOnly: true, secure: secure(), sameSite: 'lax', path: '/', maxAge: 0 });
}

export function setAgeVerified() {
  cookies().set(AGE_COOKIE, '1', { httpOnly: true, secure: secure(), sameSite: 'lax', path: '/', maxAge: 7 * 86400 });
}

export function isAgeVerified() {
  return cookies().get(AGE_COOKIE)?.value === '1';
}
