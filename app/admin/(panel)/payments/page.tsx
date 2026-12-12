import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { db } from '@/lib/supabase/admin';
import { METHOD_LABEL, PAY_COLOR, PAY_LABEL } from '@/lib/orders';
import { formatDate, inr, istDateToUtc } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function PaymentsPage({ searchParams }: { searchParams: { from?: string; to?: string } }) {
  await requireAdmin('payments');
  const from = searchParams.from ? istDateToUtc(searchParams.from) : null;
  const to = searchParams.to ? istDateToUtc(searchParams.to) : null;

  // payments joined with their (non-cancelled) order; filter by order date
  let q = db()
    .from('payments')
    .select('order_id, method, status, amount_paid, refund_amount, reference_no, paid_at, orders!inner(id, order_no, created_at, total, status, customer_name, customer_phone)')
    .neq('orders.status', 'cancelled')
    .order('updated_at', { ascending: false })
    .limit(500);
  if (from) q = q.gte('orders.created_at', from.toISOString());
  if (to) q = q.lt('orders.created_at', new Date(to.getTime() + 86400000).toISOString());
  const { data } = await q;
  const rows = ((data ?? []) as any[]).map((r) => ({ ...r, order: Array.isArray(r.orders) ? r.orders[0] : r.orders }));

  let received = 0, refunded = 0, pending = 0;
  for (const r of rows) {
    received += Number(r.amount_paid);
    refunded += Number(r.refund_amount);
    if (r.status === 'unpaid' || r.status === 'partial') pending += Number(r.order.total) - Number(r.amount_paid);
  }
  const exportQs = new URLSearchParams(Object.entries(searchParams).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Payments</h1>
          <p className="text-sm text-stone-500">Summary of payments recorded against orders (cancelled orders excluded).</p>
        </div>
        <a href={`/admin/payments/export?${exportQs}`} className="btn btn-outline btn-sm">⬇ Export CSV / Excel</a>
      </div>

      <form method="get" className="card flex flex-wrap items-end gap-3 p-4">
        <div><label className="label" htmlFor="from">Orders from</label><input id="from" type="date" name="from" className="input" defaultValue={searchParams.from} /></div>
        <div><label className="label" htmlFor="to">to</label><input id="to" type="date" name="to" className="input" defaultValue={searchParams.to} /></div>
        <button className="btn btn-primary btn-sm">Apply</button>
        <Link href="/admin/payments" className="btn btn-outline btn-sm">Reset</Link>
      </form>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card p-4"><p className="label !mb-0">Total received</p><p className="font-serif text-2xl font-semibold text-emerald-700">{inr(received - refunded)}</p><p className="text-xs text-stone-500">{inr(received)} paid − {inr(refunded)} refunded</p></div>
        <div className="card p-4"><p className="label !mb-0">Pending</p><p className="font-serif text-2xl font-semibold text-amber-700">{inr(pending)}</p></div>
        <div className="card p-4"><p className="label !mb-0">Refunded</p><p className="font-serif text-2xl font-semibold text-stone-700">{inr(refunded)}</p></div>
      </div>

      <div className="card overflow-hidden">
        {rows.length === 0 ? (
          <p className="p-10 text-center text-sm text-stone-500">No payment records in this period.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px]">
              <thead className="bg-stone-50">
                <tr><th className="th">Order</th><th className="th">Customer</th><th className="th">Total</th><th className="th">Paid</th><th className="th">Method</th><th className="th">Status</th><th className="th">Reference</th><th className="th">Paid on</th></tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {rows.map((r) => (
                  <tr key={r.order_id} className="hover:bg-stone-50">
                    <td className="td"><Link href={`/admin/orders/${r.order_id}`} className="font-semibold text-wine-700 hover:underline">{r.order.order_no}</Link></td>
                    <td className="td">{r.order.customer_name || r.order.customer_phone}</td>
                    <td className="td">{inr(r.order.total)}</td>
                    <td className="td">{inr(r.amount_paid)}</td>
                    <td className="td">{r.method ? METHOD_LABEL[r.method] : '—'}</td>
                    <td className="td"><span className={`badge ${PAY_COLOR[r.status]}`}>{PAY_LABEL[r.status]}</span></td>
                    <td className="td text-stone-500">{r.reference_no || '—'}</td>
                    <td className="td text-stone-500">{r.paid_at ? formatDate(r.paid_at) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
