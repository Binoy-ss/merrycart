import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { db } from '@/lib/supabase/admin';
import { getSettings } from '@/lib/settings';
import { first, formatDateTime, inr, istDayStart, istMonthStart } from '@/lib/utils';
import { STATUS_COLOR, STATUS_LABEL } from '@/lib/orders';
import BarChart from '@/components/admin/BarChart';
import Flash from '@/components/admin/Flash';

export const dynamic = 'force-dynamic';

function Stat({ label, value, sub, href }: { label: string; value: string | number; sub?: string; href?: string }) {
  const body = (
    <div className="card h-full p-4 transition hover:shadow-soft">
      <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">{label}</p>
      <p className="mt-1 font-serif text-2xl font-semibold text-wine-800">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-stone-500">{sub}</p>}
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export default async function Dashboard({ searchParams }: { searchParams: { range?: string; denied?: string } }) {
  await requireAdmin('dashboard');
  const supabase = db();
  const settings = await getSettings();
  const days = searchParams.range === '30' ? 30 : 7;

  const todayStart = istDayStart(0).toISOString();
  const monthStart = istMonthStart().toISOString();
  const chartStart = istDayStart(-(days - 1));

  const [today, pending, monthPaid, openOrders, lowStock, chartOrders, recent] = await Promise.all([
    supabase.from('orders').select('id', { count: 'exact', head: true }).gte('created_at', todayStart),
    supabase.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('payments').select('amount_paid, refund_amount').gte('paid_at', monthStart),
    supabase.from('orders').select('total, payments(status, amount_paid)').neq('status', 'cancelled'),
    supabase
      .from('products')
      .select('id, name, stock')
      .neq('status', 'hidden')
      .lte('stock', settings.low_stock_threshold)
      .order('stock')
      .limit(8),
    supabase.from('orders').select('created_at, total, status').gte('created_at', chartStart.toISOString()).neq('status', 'cancelled'),
    supabase
      .from('orders')
      .select('id, order_no, created_at, status, total, customer_name, customer_phone')
      .order('created_at', { ascending: false })
      .limit(8),
  ]);

  const revenueMonth = (monthPaid.data ?? []).reduce((s, p: any) => s + Number(p.amount_paid) - Number(p.refund_amount), 0);

  let pendingCount = 0;
  let pendingAmount = 0;
  for (const o of (openOrders.data ?? []) as any[]) {
    const pay = first<any>(o.payments);
    const st = pay?.status ?? 'unpaid';
    if (st === 'unpaid' || st === 'partial') {
      pendingCount += 1;
      pendingAmount += Number(o.total) - Number(pay?.amount_paid ?? 0);
    }
  }

  // chart buckets per IST day
  const buckets = Array.from({ length: days }, (_, i) => {
    const d = new Date(chartStart.getTime() + i * 86400000);
    const label = d.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' });
    return { label, value: 0, count: 0, start: d.getTime() };
  });
  for (const o of (chartOrders.data ?? []) as any[]) {
    const t = new Date(o.created_at).getTime();
    const idx = Math.floor((t - chartStart.getTime()) / 86400000);
    if (idx >= 0 && idx < days) {
      buckets[idx].value += Number(o.total);
      buckets[idx].count += 1;
    }
  }
  const chartTotal = buckets.reduce((s, b) => s + b.value, 0);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl">Dashboard</h1>
        <p className="text-sm text-stone-500">A quick look at how the shop is doing.</p>
      </div>
      <Flash sp={searchParams} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Today's orders" value={today.count ?? 0} href="/admin/orders" />
        <Stat label="Pending orders" value={pending.count ?? 0} sub="Need confirmation" href="/admin/orders?status=pending" />
        <Stat label="Revenue this month" value={inr(revenueMonth)} sub="Payments received" />
        <Stat label="Payments pending" value={inr(pendingAmount)} sub={`${pendingCount} order${pendingCount === 1 ? '' : 's'}`} href="/admin/orders?pay_status=unpaid" />
        <Stat label="Low stock" value={lowStock.data?.length ?? 0} sub={`≤ ${settings.low_stock_threshold} left`} />
      </div>

      <section className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl">Orders & revenue</h2>
            <p className="text-xs text-stone-500">Bar height = order value, number = orders. Last {days} days: {inr(chartTotal)}</p>
          </div>
          <div className="flex gap-2">
            <Link href="/admin?range=7" className={`btn btn-sm ${days === 7 ? 'btn-primary' : 'btn-outline'}`}>7 days</Link>
            <Link href="/admin?range=30" className={`btn btn-sm ${days === 30 ? 'btn-primary' : 'btn-outline'}`}>30 days</Link>
          </div>
        </div>
        <div className="mt-4">
          <BarChart data={buckets} ariaLabel={`Order value per day for the last ${days} days`} />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between p-5 pb-3">
            <h2 className="text-xl">Recent orders</h2>
            <Link href="/admin/orders" className="text-sm font-medium text-wine-700 hover:underline">View all →</Link>
          </div>
          {(recent.data ?? []).length === 0 ? (
            <p className="p-8 text-center text-sm text-stone-500">No orders yet. They will appear here as soon as a customer taps Buy Now.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px]">
                <tbody className="divide-y divide-stone-100">
                  {(recent.data as any[]).map((o) => (
                    <tr key={o.id} className="hover:bg-stone-50">
                      <td className="td"><Link href={`/admin/orders/${o.id}`} className="font-semibold text-wine-700 hover:underline">{o.order_no}</Link></td>
                      <td className="td">{o.customer_name || o.customer_phone}</td>
                      <td className="td text-stone-500">{formatDateTime(o.created_at)}</td>
                      <td className="td"><span className={`badge ${STATUS_COLOR[o.status]}`}>{STATUS_LABEL[o.status]}</span></td>
                      <td className="td text-right font-semibold">{inr(o.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card p-5">
          <h2 className="text-xl">Low stock</h2>
          {(lowStock.data ?? []).length === 0 ? (
            <p className="mt-3 text-sm text-stone-500">All products are well stocked. 🎉</p>
          ) : (
            <ul className="mt-3 divide-y divide-stone-100">
              {(lowStock.data as any[]).map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2 text-sm">
                  <Link href={`/admin/products/${p.id}`} className="text-stone-700 hover:text-wine-700 hover:underline">{p.name}</Link>
                  <span className={`badge ${p.stock === 0 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'}`}>{p.stock} left</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
