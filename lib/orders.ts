import { db } from '@/lib/supabase/admin';
import { istDateToUtc } from '@/lib/utils';

export const ORDER_STATUSES = ['pending', 'confirmed', 'preparing', 'out_for_delivery', 'delivered', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAY_STATUSES = ['unpaid', 'partial', 'paid', 'refunded'] as const;
export const PAY_METHODS = ['upi', 'cod', 'bank_transfer', 'card_store'] as const;

export const STATUS_LABEL: Record<string, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};
export const STATUS_COLOR: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-800',
  confirmed: 'bg-sky-100 text-sky-800',
  preparing: 'bg-violet-100 text-violet-800',
  out_for_delivery: 'bg-indigo-100 text-indigo-800',
  delivered: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-stone-200 text-stone-600',
};
export const PAY_LABEL: Record<string, string> = {
  unpaid: 'Unpaid',
  partial: 'Partially paid',
  paid: 'Paid',
  refunded: 'Refunded',
};
export const PAY_COLOR: Record<string, string> = {
  unpaid: 'bg-red-100 text-red-700',
  partial: 'bg-orange-100 text-orange-800',
  paid: 'bg-emerald-100 text-emerald-800',
  refunded: 'bg-stone-200 text-stone-600',
};
export const METHOD_LABEL: Record<string, string> = {
  upi: 'UPI',
  cod: 'Cash on delivery',
  bank_transfer: 'Bank transfer',
  card_store: 'Card at store',
};

export type OrderFilters = {
  from?: string;
  to?: string;
  status?: string;
  pay_status?: string;
  method?: string;
  category?: string;
  q?: string;
  sort?: string;
  dir?: string;
};

export function filtersFromParams(sp: Record<string, string | string[] | undefined>): OrderFilters {
  const g = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v) || undefined;
  };
  return {
    from: g('from'),
    to: g('to'),
    status: g('status'),
    pay_status: g('pay_status'),
    method: g('method'),
    category: g('category'),
    q: g('q'),
    sort: g('sort'),
    dir: g('dir'),
  };
}

/** Builds the filtered orders query shared by the list page and the CSV export. */
export function buildOrdersQuery(f: OrderFilters, withCount = false) {
  const catInner = f.category ? '!inner' : '';
  const payInner = f.pay_status || f.method ? '!inner' : '';
  let q: any = db()
    .from('orders')
    .select(
      `id, order_no, created_at, status, total, delivery_date, address, notes, customer_name, customer_phone,
       order_items${catInner}(id, product_name, variant, qty, price, category_slug),
       payments${payInner}(method, status, amount_paid, refund_amount, reference_no, paid_at)`,
      withCount ? { count: 'exact' } : undefined,
    );

  const from = f.from ? istDateToUtc(f.from) : null;
  const to = f.to ? istDateToUtc(f.to) : null;
  if (from) q = q.gte('created_at', from.toISOString());
  if (to) q = q.lt('created_at', new Date(to.getTime() + 86400000).toISOString());
  if (f.status && (ORDER_STATUSES as readonly string[]).includes(f.status)) q = q.eq('status', f.status);
  if (f.pay_status && (PAY_STATUSES as readonly string[]).includes(f.pay_status)) q = q.eq('payments.status', f.pay_status);
  if (f.method && (PAY_METHODS as readonly string[]).includes(f.method)) q = q.eq('payments.method', f.method);
  if (f.category && /^[a-z0-9-]+$/.test(f.category)) q = q.eq('order_items.category_slug', f.category);
  if (f.q) {
    const s = f.q.replace(/[,()%*\\]/g, ' ').trim().slice(0, 60);
    if (s) q = q.or(`order_no.ilike.%${s}%,customer_phone.ilike.%${s}%,customer_name.ilike.%${s}%`);
  }
  const col = f.sort === 'amount' ? 'total' : 'created_at';
  q = q.order(col, { ascending: f.dir === 'asc' });
  return q;
}

export function itemsSummary(items: any[] | null | undefined) {
  return (items ?? []).map((i) => `${i.product_name}${i.variant ? ` (${i.variant})` : ''} x${i.qty}`).join('; ');
}

/** Simple abuse guard shared by the order routes: max 15 orders per phone per hour. */
export async function tooManyOrders(phone: string) {
  const hourAgo = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await db().from('orders').select('id', { count: 'exact', head: true }).eq('customer_phone', phone).gte('created_at', hourAgo);
  return (count ?? 0) >= 15;
}

export type NewOrderItem = { product_id: string | null; product_name: string; category_slug: string | null; variant: string | null; qty: number; price: number };

/** Creates a pending order with its items, payment row and history entry. Rolls back on failure. */
export async function placeOrder(o: {
  userId: string | null; name: string; phone: string; total: number; deliveryDate: string | null;
  address: string | null; notes: string | null; items: NewOrderItem[]; historyNote: string;
}): Promise<{ id: string; order_no: string } | null> {
  const supabase = db();
  const { data: order, error } = await supabase
    .from('orders')
    .insert({
      user_id: o.userId, customer_name: o.name, customer_phone: o.phone, status: 'pending',
      total: o.total, delivery_date: o.deliveryDate, address: o.address, notes: o.notes,
    })
    .select('id, order_no')
    .single();
  if (error || !order) {
    console.error('[orders] insert failed', error);
    return null;
  }
  const results = await Promise.all([
    supabase.from('order_items').insert(o.items.map((i) => ({ ...i, order_id: order.id }))),
    supabase.from('payments').insert({ order_id: order.id, status: 'unpaid', amount_paid: 0 }),
    supabase.from('order_status_history').insert({ order_id: order.id, status: 'pending', note: o.historyNote, changed_by: 'customer' }),
  ]);
  if (results.some((r) => r.error)) {
    console.error('[orders] child insert failed', results.map((r) => r.error));
    await supabase.from('orders').delete().eq('id', order.id);
    return null;
  }
  return order;
}

export const whatsappUrl = (number: string, lines: string[]) =>
  `https://wa.me/${number}?text=${encodeURIComponent(lines.filter(Boolean).join('\n'))}`;
