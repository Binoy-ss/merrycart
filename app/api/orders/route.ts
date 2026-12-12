import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/supabase/admin';
import { getSession, isAgeVerified } from '@/lib/session';
import { getSettings } from '@/lib/settings';
import { sameOrigin } from '@/lib/request';
import { placeOrder, tooManyOrders, whatsappUrl } from '@/lib/orders';
import { effectivePrice, inr, istToday, prettyPhone } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const schema = z.object({
  productId: z.string().uuid(),
  variantId: z.string().uuid().nullish(),
  qty: z.number().int().min(1).max(50),
  deliveryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')),
  address: z.string().trim().max(500).optional(),
  notes: z.string().trim().max(500).optional(),
});

const err = (error: string, status: number, code?: string) => NextResponse.json({ error, code }, { status });

export async function POST(req: Request) {
  if (!sameOrigin(req)) return err('Forbidden', 403);

  const session = await getSession();
  if (!session) return err('Please log in to place an order.', 401, 'LOGIN_REQUIRED');

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err('Please check your order details.', 400);
  const input = parsed.data;

  const supabase = db();
  const settings = await getSettings();
  if (!settings.whatsapp_number) return err('Ordering is temporarily unavailable. Please contact the shop directly.', 503);

  const { data: user } = await supabase.from('users').select('*').eq('id', session.uid).maybeSingle();
  if (!user) return err('Please log in again.', 401, 'LOGIN_REQUIRED');
  if (await tooManyOrders(user.id)) return err('Too many orders in a short time. Please try again later.', 429);

  // validate product and price on the SERVER (never trust the browser)
  const { data: product } = await supabase
    .from('products')
    .select('*, category:categories(*), variants:product_variants(*)')
    .eq('id', input.productId)
    .maybeSingle();
  if (!product || product.status === 'hidden' || !product.category?.is_active) return err('This product is no longer available.', 404);
  const cat = product.category;
  if (cat.age_restricted) {
    if (!settings.wine_enabled) return err('This product is not available right now.', 404);
    if (settings.age_gate_enabled && !isAgeVerified()) return err('Please confirm your age to order wine.', 403, 'AGE_REQUIRED');
  }
  if (product.status === 'out_of_stock' || product.stock <= 0) return err('Sorry, this product is out of stock.', 409);
  if (product.stock < input.qty) return err(`Only ${product.stock} left in stock.`, 409);

  let variantLabel: string | null = null;
  let unitPrice = effectivePrice(product);
  if (product.variants.length > 0) {
    const v = product.variants.find((x: any) => x.id === input.variantId);
    if (!v) return err('Please choose an option (size / scent / volume).', 400);
    variantLabel = v.label;
    unitPrice = Number(v.price);
  }
  if (input.deliveryDate && input.deliveryDate < istToday()) return err('Delivery date cannot be in the past.', 400);

  const total = Math.round(unitPrice * input.qty * 100) / 100;
  // the saved address is only used for OTP-verified sessions (it is echoed back in the WhatsApp link)
  const address = input.address || (session.verified ? user.address : null) || null;

  const order = await placeOrder({
    userId: user.id, name: user.name || '', phone: user.phone, total,
    deliveryDate: input.deliveryDate || null, address, notes: input.notes || null,
    items: [{ product_id: product.id, product_name: product.name, category_slug: cat.slug, variant: variantLabel, qty: input.qty, price: unitPrice }],
    historyNote: 'Order placed on the website',
  });
  if (!order) return err('Could not place your order. Please try again.', 500);

  return NextResponse.json({
    ok: true,
    orderNo: order.order_no,
    whatsappUrl: whatsappUrl(settings.whatsapp_number, [
      'Hi, I would like to order:',
      `Order ID: ${order.order_no}`,
      `Product: ${product.name}${variantLabel ? ` (${variantLabel})` : ''}`,
      `Quantity: ${input.qty}`,
      `Price: ${inr(total)}`,
      `Name: ${user.name || '—'}`,
      `Phone: ${prettyPhone(user.phone)}`,
      `Delivery date/address: ${[input.deliveryDate, address].filter(Boolean).join(' / ') || '____'}`,
      input.notes ? `Notes: ${input.notes}` : '',
    ]),
  });
}
