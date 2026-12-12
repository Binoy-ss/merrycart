'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { db } from '@/lib/supabase/admin';
import { done, fail } from '@/lib/flash';
import { normalizePhone } from '@/lib/utils';

const P = '/admin/settings';
const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();

function urlList(raw: string, max: number): string[] {
  try {
    const r = z.array(z.string().url()).max(max).safeParse(JSON.parse(raw || '[]'));
    return r.success ? r.data : [];
  } catch {
    return [];
  }
}

export async function saveSettings(fd: FormData) {
  await requireAdmin('settings');

  let wa = str(fd, 'whatsapp_number').replace(/\D/g, '');
  if (wa.length === 10) wa = '91' + wa;
  if (wa && !/^\d{11,15}$/.test(wa)) fail(P, 'WhatsApp number must include the country code, e.g. 919876543210.');

  const map = str(fd, 'map_embed_url');
  if (map && !map.startsWith('https://www.google.com/maps/embed')) {
    fail(P, 'Map link must be a Google Maps "Embed a map" link (starts with https://www.google.com/maps/embed).');
  }
  const threshold = Math.max(0, Math.min(1000, Math.trunc(Number(str(fd, 'low_stock_threshold')) || 5)));

  const entries: Record<string, unknown> = {
    shop_name: str(fd, 'shop_name').slice(0, 80) || 'My Shop',
    tagline: str(fd, 'tagline').slice(0, 160),
    logo_url: urlList(str(fd, 'logo'), 1)[0] ?? '',
    whatsapp_number: wa,
    phone: str(fd, 'phone').slice(0, 30),
    address: str(fd, 'address').slice(0, 300),
    working_hours: str(fd, 'working_hours').slice(0, 200),
    map_embed_url: map,
    banners: urlList(str(fd, 'banners'), 5),
    hero_title: str(fd, 'hero_title').slice(0, 120),
    hero_subtitle: str(fd, 'hero_subtitle').slice(0, 300),
    offer_title: str(fd, 'offer_title').slice(0, 100),
    offer_text: str(fd, 'offer_text').slice(0, 400),
    wine_enabled: fd.get('wine_enabled') === 'on',
    age_gate_enabled: fd.get('age_gate_enabled') === 'on',
    low_stock_threshold: threshold,
  };

  const { error } = await db()
    .from('settings')
    .upsert(Object.entries(entries).map(([key, value]) => ({ key, value })), { onConflict: 'key' });
  if (error) fail(P, 'Could not save the settings.');
  revalidatePath('/', 'layout');
  done(P, 'Settings saved.');
}

export async function addAdmin(fd: FormData) {
  await requireAdmin('settings');
  const phone = normalizePhone(str(fd, 'phone'));
  if (!phone) fail(P, 'Enter a valid 10-digit mobile number.');
  const role = str(fd, 'role');
  if (role !== 'owner' && role !== 'staff') fail(P, 'Choose a role.');
  const { error } = await db()
    .from('admin_allowlist')
    .upsert({ phone, role, name: str(fd, 'name').slice(0, 60) || null }, { onConflict: 'phone' });
  if (error) fail(P, 'Could not add this number.');
  done(P, 'Team member saved.');
}

export async function removeAdmin(fd: FormData) {
  const me = await requireAdmin('settings');
  const phone = str(fd, 'phone');
  if (phone === me.user.phone) fail(P, 'You cannot remove your own access.');
  const supabase = db();
  const { data: target } = await supabase.from('admin_allowlist').select('role').eq('phone', phone).maybeSingle();
  if (target?.role === 'owner') {
    const { count } = await supabase.from('admin_allowlist').select('phone', { count: 'exact', head: true }).eq('role', 'owner');
    if ((count ?? 0) <= 1) fail(P, 'There must be at least one owner.');
  }
  await supabase.from('admin_allowlist').delete().eq('phone', phone);
  done(P, 'Team member removed.');
}
