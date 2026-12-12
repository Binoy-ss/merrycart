import { getAdmin } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { db } from '@/lib/supabase/admin';
import { csvResponse } from '@/lib/csv';
import { METHOD_LABEL, PAY_LABEL } from '@/lib/orders';
import { formatDate, istDateToUtc } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const admin = await getAdmin();
  if (!admin || !can(admin.role, 'payments')) return new Response('Forbidden', { status: 403 });

  const sp = new URL(req.url).searchParams;
  const from = sp.get('from') ? istDateToUtc(sp.get('from')!) : null;
  const to = sp.get('to') ? istDateToUtc(sp.get('to')!) : null;

  let q = db()
    .from('payments')
    .select('order_id, method, status, amount_paid, refund_amount, reference_no, paid_at, notes, orders!inner(order_no, created_at, total, status, customer_name, customer_phone)')
    .neq('orders.status', 'cancelled')
    .order('updated_at', { ascending: false })
    .limit(5000);
  if (from) q = q.gte('orders.created_at', from.toISOString());
  if (to) q = q.lt('orders.created_at', new Date(to.getTime() + 86400000).toISOString());
  const { data, error } = await q;
  if (error) return new Response('Export failed', { status: 500 });

  const rows: (string | number | null)[][] = [
    ['Order ID', 'Customer', 'Phone', 'Order total', 'Payment status', 'Method', 'Amount paid', 'Refunded', 'Balance', 'Reference', 'Paid on', 'Notes'],
  ];
  for (const r of (data ?? []) as any[]) {
    const o = Array.isArray(r.orders) ? r.orders[0] : r.orders;
    rows.push([
      o.order_no, o.customer_name, o.customer_phone, Number(o.total), PAY_LABEL[r.status],
      r.method ? METHOD_LABEL[r.method] : '', Number(r.amount_paid), Number(r.refund_amount),
      Math.max(0, Number(o.total) - Number(r.amount_paid)), r.reference_no ?? '', r.paid_at ? formatDate(r.paid_at) : '', r.notes ?? '',
    ]);
  }
  return csvResponse(rows, `payments-${new Date().toISOString().slice(0, 10)}.csv`);
}
