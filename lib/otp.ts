import { createHmac, randomInt, timingSafeEqual } from 'crypto';
import { db } from '@/lib/supabase/admin';

export const OTP_TTL_MINUTES = 5;
export const RESEND_COOLDOWN_SECONDS = 30;
/** First send + 3 resends per rolling hour, per phone number */
export const MAX_SENDS_PER_PHONE_PER_HOUR = 4;
export const MAX_SENDS_PER_IP_PER_HOUR = 10;
const MAX_VERIFY_ATTEMPTS = 5;

export type OtpPurpose = 'customer' | 'admin';
export class OtpError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

function hashCode(phone: string, code: string) {
  const pepper = process.env.OTP_PEPPER;
  if (!pepper || pepper.length < 16) throw new Error('OTP_PEPPER must be set (16+ random characters).');
  return createHmac('sha256', pepper).update(`${phone}:${code}`).digest('hex');
}

async function deliver(phone: string, code: string) {
  const provider = (process.env.SMS_PROVIDER || 'dev').toLowerCase();
  const digits = phone.replace(/\D/g, ''); // 91XXXXXXXXXX

  if (provider === 'dev') {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('SMS_PROVIDER=dev is not allowed in production. Configure whatsapp, msg91 or twilio.');
    }
    console.log(`\n[DEV OTP] ${phone} -> ${code}\n`);
    return;
  }

  if (provider === 'msg91') {
    const authkey = process.env.MSG91_AUTH_KEY;
    const template = process.env.MSG91_TEMPLATE_ID;
    if (!authkey || !template) throw new Error('MSG91_AUTH_KEY / MSG91_TEMPLATE_ID missing.');
    // MSG91 OTP API v5: we send our own code so only its hash needs to be stored.
    const url = new URL('https://control.msg91.com/api/v5/otp');
    url.searchParams.set('template_id', template);
    url.searchParams.set('mobile', digits);
    url.searchParams.set('otp', code);
    url.searchParams.set('otp_expiry', String(OTP_TTL_MINUTES));
    const res = await fetch(url, { method: 'POST', headers: { authkey, 'content-type': 'application/json' }, body: '{}' });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || body?.type === 'error') throw new Error(`MSG91 error: ${body?.message || res.status}`);
    return;
  }

  if (provider === 'whatsapp') {
    const phoneNumberId = process.env.META_WHATSAPP_PHONE_NUMBER_ID;
    const accessToken = process.env.META_WHATSAPP_ACCESS_TOKEN;
    const templateName = process.env.META_WHATSAPP_TEMPLATE_NAME;
    const templateLanguage = process.env.META_WHATSAPP_TEMPLATE_LANGUAGE || 'en_US';
    if (!phoneNumberId || !accessToken || !templateName) {
      throw new Error('META_WHATSAPP_PHONE_NUMBER_ID, META_WHATSAPP_ACCESS_TOKEN and META_WHATSAPP_TEMPLATE_NAME are missing.');
    }

    const res = await fetch(`https://graph.facebook.com/v23.0/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${accessToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: `+${digits}`,
        type: 'template',
        template: {
          name: templateName,
          language: { code: templateLanguage },
          components: [{
            type: 'body',
            parameters: [{ type: 'text', text: code }],
          }],
        },
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(`Meta WhatsApp error: ${body?.error?.message || body?.message || res.status}`);
    }
    return;
  }

  if (provider === 'twilio') {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    const from = process.env.TWILIO_FROM;
    if (!sid || !token || !from) throw new Error('Twilio env vars missing.');
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        authorization: 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64'),
        'content-type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        To: phone,
        From: from,
        Body: `Merrycart Your One time otp is ${code}. login to merry cart`,
      }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(`Twilio error: ${body?.message || res.status}`);
    }
    return;
  }

  throw new Error(`Unknown SMS_PROVIDER "${provider}".`);
}

/** Creates + sends an OTP. Returns the code only for the dev provider outside production. */
export async function sendOtp(phone: string, ip: string, purpose: OtpPurpose): Promise<{ devCode?: string }> {
  const supabase = db();
  const hourAgo = new Date(Date.now() - 3600_000).toISOString();

  // opportunistic cleanup of old rows
  await supabase.from('otp_codes').delete().lt('created_at', new Date(Date.now() - 86400_000).toISOString());

  const [byPhone, byIp] = await Promise.all([
    supabase.from('otp_codes').select('created_at').eq('phone', phone).gte('created_at', hourAgo).order('created_at', { ascending: false }),
    supabase.from('otp_codes').select('id', { count: 'exact', head: true }).eq('ip', ip).gte('created_at', hourAgo),
  ]);
  const phoneRows = byPhone.data ?? [];
  if (phoneRows.length >= MAX_SENDS_PER_PHONE_PER_HOUR) {
    throw new OtpError('Too many OTP requests for this number. Please try again in an hour.', 429);
  }
  if ((byIp.count ?? 0) >= MAX_SENDS_PER_IP_PER_HOUR) {
    throw new OtpError('Too many OTP requests from your network. Please try again later.', 429);
  }
  const last = phoneRows[0];
  if (last && Date.now() - new Date(last.created_at).getTime() < RESEND_COOLDOWN_SECONDS * 1000) {
    throw new OtpError(`Please wait ${RESEND_COOLDOWN_SECONDS} seconds before requesting another OTP.`, 429);
  }

  // Admin login: do not reveal (or spend SMS credits on) numbers that are not allow-listed.
  if (purpose === 'admin') {
    const { data } = await supabase.from('admin_allowlist').select('phone').eq('phone', phone).maybeSingle();
    if (!data) {
      await supabase.from('otp_codes').insert({
        phone, purpose, ip, code_hash: 'none', consumed: true, expires_at: new Date().toISOString(),
      });
      return {};
    }
  }

  const code = String(randomInt(100000, 1000000));
  await supabase.from('otp_codes').update({ consumed: true }).eq('phone', phone).eq('consumed', false);
  const { data: row, error } = await supabase
    .from('otp_codes')
    .insert({
      phone,
      purpose,
      ip,
      code_hash: hashCode(phone, code),
      expires_at: new Date(Date.now() + OTP_TTL_MINUTES * 60_000).toISOString(),
    })
    .select('id')
    .single();
  if (error || !row) throw new Error('Could not create OTP.');

  try {
    await deliver(phone, code);
  } catch (e) {
    await supabase.from('otp_codes').delete().eq('id', row.id);
    console.error('[otp] delivery failed:', e);
    throw new OtpError('We could not send the SMS right now. Please try again shortly.', 502);
  }

  const dev = (process.env.SMS_PROVIDER || 'dev') === 'dev' && process.env.NODE_ENV !== 'production';
  return dev ? { devCode: code } : {};
}

/** Verifies an OTP and returns the (possibly newly created) user. */
export async function verifyOtp(phone: string, code: string, purpose: OtpPurpose) {
  const supabase = db();
  const { data: row } = await supabase
    .from('otp_codes')
    .select('*')
    .eq('phone', phone)
    .eq('purpose', purpose)
    .eq('consumed', false)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!row || new Date(row.expires_at).getTime() < Date.now()) {
    throw new OtpError('This OTP has expired or was not requested. Please request a new one.', 400);
  }
  if (row.attempts >= MAX_VERIFY_ATTEMPTS) {
    await supabase.from('otp_codes').update({ consumed: true }).eq('id', row.id);
    throw new OtpError('Too many wrong attempts. Please request a new OTP.', 429);
  }

  const expected = Buffer.from(hashCode(phone, code), 'hex');
  const actual = Buffer.from(row.code_hash, 'hex');
  const ok = expected.length === actual.length && timingSafeEqual(expected, actual);
  if (!ok) {
    await supabase.from('otp_codes').update({ attempts: row.attempts + 1 }).eq('id', row.id);
    throw new OtpError('Incorrect OTP. Please check the code and try again.', 400);
  }

  // single-use: only one concurrent request can flip consumed false -> true
  const { data: claimed } = await supabase
    .from('otp_codes')
    .update({ consumed: true })
    .eq('id', row.id)
    .eq('consumed', false)
    .select('id');
  if (!claimed || claimed.length === 0) throw new OtpError('This OTP was already used.', 400);

  let isNew = false;
  let { data: user } = await supabase.from('users').select('*').eq('phone', phone).maybeSingle();
  if (!user) {
    const ins = await supabase.from('users').insert({ phone }).select('*').single();
    if (ins.error) {
      // unique violation from a parallel request: read again
      const again = await supabase.from('users').select('*').eq('phone', phone).maybeSingle();
      user = again.data;
    } else {
      user = ins.data;
      isNew = true;
    }
  }
  if (!user) throw new Error('Could not load user.');
  return { user, isNew };
}
