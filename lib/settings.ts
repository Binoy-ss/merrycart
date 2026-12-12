import { cache } from 'react';
import { db } from '@/lib/supabase/admin';
import type { Settings } from '@/lib/types';

export const DEFAULT_SETTINGS: Settings = {
  shop_name: 'Merry Cart',
  tagline: 'Cakes, candles & wines for every celebration',
  logo_url: '',
  whatsapp_number: '',
  phone: '',
  address: '',
  working_hours: '',
  map_embed_url: '',
  banners: [],
  hero_title: 'Make every celebration special',
  hero_subtitle: 'Freshly baked cakes, hand-poured candles and fine wines, ordered in a tap on WhatsApp.',
  offer_title: 'Festive Season Offers',
  offer_text: '',
  wine_enabled: true,
  age_gate_enabled: true,
  low_stock_threshold: 5,
};

export function whatsappDigits(raw: string | undefined | null) {
  let d = (raw || '').replace(/\D/g, '');
  if (d.length === 10) d = '91' + d;
  return d;
}

/** Settings from the dashboard, falling back to defaults / env. Cached per request. */
export const getSettings = cache(async (): Promise<Settings> => {
  const merged: Settings = { ...DEFAULT_SETTINGS };
  try {
    const { data } = await db().from('settings').select('key,value');
    for (const row of data ?? []) {
      if (row.key in merged) (merged as Record<string, unknown>)[row.key] = row.value;
    }
  } catch (e) {
    console.error('[settings] could not load settings', e);
  }
  if (!Array.isArray(merged.banners)) merged.banners = [];
  merged.whatsapp_number = whatsappDigits(merged.whatsapp_number || process.env.SHOP_WHATSAPP_NUMBER);
  merged.low_stock_threshold = Number(merged.low_stock_threshold) || 5;
  return merged;
});
