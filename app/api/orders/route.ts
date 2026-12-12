import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/supabase/admin';
import { getSession, isAgeVerified } from '@/lib/session';
import { getSettings } from '@/lib/settings';
import { sameOrigin } from '@/lib/request';
import { effectivePrice, inr, istToday, prettyPhone } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const schema = z.object({
  productId: z.string().uuid(),
  variantId: z.string().uuid().nullish(),
  qty: z.number().int().min(1).max(50),
  deliveryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')),
  address: z.string().trim().max(500).optional(),
  locationUrl: z.string().url().max(1000).optional().or(z.literal('')),
  notes: z.string().trim().max(500).optional(),
});

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  // 1. login required
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Please log in to place an order.', code: 'LOGIN_REQUIRED' }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Please check your order details.' }, { status: 400 });
  const input = parsed.data;

  const supabase = db();
  const settings = await getSettings();
  if (!settings.whatsapp_number) {
    return NextResponse.json({ error: 'Ordering is temporarily unavailable. Please contact the shop directly.' }, { status: 503 });
  }

  const { data: user } = await supabase.from('users').select('*').eq('id', session.uid).maybeSingle();
  if (!user) return NextResponse.json({ error: 'Please log in again.', code: 'LOGIN_REQUIRED' }, { status: 401 });

  // simple abuse guard: max 15 orders per user per hour
  const hourAgo = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await supabase.from('orders').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', hourAgo);
  if ((count ?? 0) >= 15) return NextResponse.json({ error: 'Too many orders in a short time. Please try again later.' }, { status: 429 });

  // 2. validate product on the SERVER (never trust the price from the browser)
  const { data: product } = await supabase
    .from('products')
    .select('*, category:categories(*), variants:product_variants(*)')
    .eq('id', input.productId)
    .maybeSingle();
  if (!product || product.status === 'hidden' || !product.category?.is_active) {
    return NextResponse.json({ error: 'This product is no longer available.' }, { status: 404 });
  }
  const cat = product.category;
  if (cat.age_restricted) {
    if (!settings.wine_enabled) return NextResponse.json({ error: 'This product is not available right now.' }, { status: 404 });
    if (settings.age_gate_enabled && !isAgeVerified()) {
      return NextResponse.json({ error: 'Please confirm your age to order wine.', code: 'AGE_REQUIRED' }, { status: 403 });
    }
  }
  if (product.status === 'out_of_stock' || product.stock <= 0) {
    return NextResponse.json({ error: 'Sorry, this product is out of stock.' }, { status: 409 });
  }
  if (product.stock < input.qty) {
    return NextResponse.json({ error: `Only ${product.stock} left in stock.` }, { status: 409 });
  }

  let variantLabel: string | null = null;
  let unitPrice = effectivePrice(product);
  if (product.variants.length > 0) {
    const v = product.variants.find((x: any) => x.id === input.variantId);
    if (!v) return NextResponse.json({ error: 'Please choose an option (size / scent / volume).' }, { status: 400 });
    variantLabel = v.label;
    unitPrice = Number(v.price);
  }

  if (input.deliveryDate && input.deliveryDate < istToday()) {
    return NextResponse.json({ error: 'Delivery date cannot be in the past.' }, { status: 400 });
  }

  const total = Math.round(unitPrice * input.qty * 100) / 100;
  const address = input.address || user.address || null;
  const locationNote = input.locationUrl ? `Google location: ${input.locationUrl}` : null;

  // 3. create order (status Pending) + item + payment + history
  const { data: order, error } = await supabase
    .from('orders')
    .insert({
      user_id: user.id,
      customer_name: user.name || '',
      customer_phone: user.phone,
      status: 'pending',
      total,
      delivery_date: input.deliveryDate || null,
      address,
      notes: [input.notes, locationNote].filter(Boolean).join('\n') || null,
    })
    .select('id, order_no')
    .single();
  if (error || !order) {
    console.error('[orders] insert failed', error);
    return NextResponse.json({ error: 'Could not place your order. Please try again.' }, { status: 500 });
  }

  const results = await Promise.all([
    supabase.from('order_items').insert({
      order_id: order.id,
      product_id: product.id,
      product_name: product.name,
      category_slug: cat.slug,
      variant: variantLabel,
      qty: input.qty,
      price: unitPrice,
    }),
    supabase.from('payments').insert({ order_id: order.id, status: 'unpaid', amount_paid: 0 }),
    supabase.from('order_status_history').insert({
      order_id: order.id,
      status: 'pending',
      note: 'Order placed on the website',
      changed_by: 'customer',
    }),
  ]);
  if (results.some((r) => r.error)) {
    console.error('[orders] child insert failed', results.map((r) => r.error));
    await supabase.from('orders').delete().eq('id', order.id);
    return NextResponse.json({ error: 'Could not place your order. Please try again.' }, { status: 500 });
  }

  // 4. WhatsApp deep link with a prefilled message
  const lines = [
    'Hi, I would like to order:',
    `Order ID: ${order.order_no}`,
    `Product: ${product.name}${variantLabel ? ` (${variantLabel})` : ''}`,
    `Quantity: ${input.qty}`,
    `Price: ${inr(total)}`,
    `Name: ${user.name || '—'}`,
    `Phone: ${prettyPhone(user.phone)}`,
    `Delivery date/address: ${[input.deliveryDate, address].filter(Boolean).join(' / ') || '____'}`,
  ];
  if (input.notes) lines.push(`Notes: ${input.notes}`);
  if (input.locationUrl) lines.push(`Google location: ${input.locationUrl}`);
  const whatsappUrl = `https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(lines.join('\n'))}`;

  return NextResponse.json({ ok: true, orderNo: order.order_no, whatsappUrl });
}
