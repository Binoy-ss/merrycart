import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isAgeVerified } from '@/lib/session';
import { getSettings } from '@/lib/settings';
import { sameOrigin } from '@/lib/request';
import { getHomepageMenu } from '@/lib/homepage-menu';
import { menuSelection, type CandleVariant, type MenuItem } from '@/lib/menu';
import { placeOrder, tooManyOrders, whatsappUrl } from '@/lib/orders';
import { inr, istToday, normalizePhone, prettyPhone } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const schema = z.object({
  name: z.string().trim().min(1).max(80),
  phone: z.string().trim().max(20),
  address: z.string().trim().min(1).max(500),
  deliveryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')),
  // only the Google Maps link the checkout builds from the browser's location
  locationUrl: z.string().regex(/^https:\/\/www\.google\.com\/maps\?q=-?\d{1,3}(\.\d+)?,-?\d{1,3}(\.\d+)?$/).optional().or(z.literal('')),
  notes: z.string().trim().max(500).optional(),
  items: z.array(z.object({ id: z.string().max(80), variantId: z.string().regex(/^[a-z0-9-]{1,80}$/).optional(), expectedColour: z.string().max(60).optional(), qty: z.number().int().min(1).max(20), expectedPrice: z.number().finite().min(0) })).min(1).max(30),
});

const err = (error: string, status: number, code?: string) => NextResponse.json({ error, code }, { status });

export async function POST(req: Request) {
  if (!sameOrigin(req)) return err('Forbidden', 403);

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err('Please check your order details.', 400);
  const input = parsed.data;
  const phone = normalizePhone(input.phone);
  if (!phone) return err('Enter a valid 10-digit Indian mobile number.', 400);
  if (input.deliveryDate && input.deliveryDate < istToday()) return err('Delivery date cannot be in the past.', 400);

  let menu;
  try {
    menu = new Map((await getHomepageMenu()).map((item) => [item.id, item]));
  } catch (error) {
    console.error('[quick-orders] Could not load the homepage menu:', error);
    return err('Ordering is temporarily unavailable. Please try again later.', 503);
  }
  const items: { item: MenuItem; selection: MenuItem | CandleVariant; qty: number }[] = [];
  for (const { id, variantId, expectedColour, qty, expectedPrice } of input.items) {
    const item = menu.get(id);
    if (!item) return err('An item in your cart is no longer available. Refresh the page and remove it.', 409);
    const selection = menuSelection(item, variantId);
    if (!selection) return err('A selected colour is no longer available. Remove it and select a colour again.', 409);
    if ('colour' in selection && selection.colour !== expectedColour) return err('A selected colour has changed. Refresh the page, then remove and add it again.', 409);
    if (selection.offerPrice !== expectedPrice) return err('A price has changed. Refresh the page, then remove and add the item again.', 409);
    items.push({ item, selection, qty });
  }

  const settings = await getSettings();
  if (!settings.whatsapp_number) return err('Ordering is temporarily unavailable. Please contact the shop directly.', 503);
  if (items.some((l) => l.item.kind === 'wines')) {
    if (!settings.wine_enabled) return err('Wine is not available right now.', 404);
    if (settings.age_gate_enabled && !isAgeVerified()) return err('Please confirm your age to order wine.', 403, 'AGE_REQUIRED');
  }

  if (await tooManyOrders(phone)) return err('Too many orders in a short time. Please try again later.', 429);

  const sum = (f: (l: (typeof items)[number]) => number) => Math.round(items.reduce((s, l) => s + f(l) * l.qty, 0) * 100) / 100;
  const total = sum((l) => l.selection.offerPrice);
  const originalTotal = sum((l) => l.selection.originalPrice);
  const notes = [input.notes, input.locationUrl && `Google location: ${input.locationUrl}`].filter(Boolean).join('\n') || null;

  const order = await placeOrder({
    userId: null, name: input.name, phone, total, deliveryDate: input.deliveryDate || null, address: input.address, notes,
    items: items.map(({ item, selection, qty }) => ({ product_id: null, product_name: item.name, category_slug: item.kind, variant: 'colour' in selection ? selection.colour : null, qty, price: selection.offerPrice })),
    historyNote: 'Quick order placed from website',
  });
  if (!order) return err('Could not save your order.', 500);

  const site = process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin;
  return NextResponse.json({
    ok: true,
    orderNo: order.order_no,
    total,
    whatsappUrl: whatsappUrl(settings.whatsapp_number, [
      'Hi, I have confirmed this order:',
      `Order ID: ${order.order_no}`,
      `Items:\n${items.map(({ item, selection, qty }) => `- ${item.name}${'colour' in selection ? ` (${selection.colour})` : ''} x${qty} — ${inr(selection.offerPrice)} each, ${inr(selection.offerPrice * qty)} total\n  Image: ${new URL(encodeURI(selection.image || item.image), site)}`).join('\n')}`,
      `Original price: ${inr(originalTotal)}`,
      `Total: ${inr(total)}`,
      `Name: ${input.name}`,
      `Phone: ${prettyPhone(phone)}`,
      `Delivery address: ${input.address}`,
      `Google location: ${input.locationUrl || 'Not shared'}`,
      input.deliveryDate ? `Delivery date: ${input.deliveryDate}` : '',
      input.notes ? `Notes: ${input.notes}` : '',
    ]),
  });
}
