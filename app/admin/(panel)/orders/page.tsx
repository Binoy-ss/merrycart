import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import {
  buildOrdersQuery, filtersFromParams, METHOD_LABEL, ORDER_STATUSES, PAY_COLOR, PAY_LABEL, PAY_METHODS, PAY_STATUSES,
  STATUS_COLOR, STATUS_LABEL, type OrderFilters,
} from '@/lib/orders';
import { first, formatDate, formatDateTime, inr } from '@/lib/utils';
import Flash from '@/components/admin/Flash';

export const dynamic = 'force-dynamic';
const PAGE_SIZE = 20;

export default async function OrdersPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  await requireAdmin('orders');
  const filters = filtersFromParams(searchParams);
  const page = Math.max(1, Number(Array.isArray(searchParams.page) ? searchParams.page[0] : searchParams.page) || 1);

  const from = (page - 1) * PAGE_SIZE;
  const { data, count, error } = await buildOrdersQuery(filters, true).range(from, from + PAGE_SIZE - 1);
  const orders = (data ?? []) as any[];
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const qs = (over: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    (Object.keys(filters) as (keyof OrderFilters)[]).forEach((k) => filters[k] && p.set(k, filters[k]!));
    Object.entries(over).forEach(([k, v]) => (v === undefined || v === '' ? p.delete(k) : p.set(k, String(v))));
    return p.toString();
  };
  const exportQs = qs({ page: undefined });
  const sortLink = (key: 'date' | 'amount') => {
    const active = (filters.sort ?? 'date') === key;
    const dir = active && filters.dir !== 'asc' ? 'asc' : 'desc';
    return `/admin/orders?${qs({ sort: key, dir, page: undefined })}`;
  };
  const arrow = (key: 'date' | 'amount') => ((filters.sort ?? 'date') === key ? (filters.dir === 'asc' ? ' ↑' : ' ↓') : '');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Orders</h1>
          <p className="text-sm text-stone-500">{total} order{total === 1 ? '' : 's'} found</p>
        </div>
        <a href={`/admin/orders/export?${exportQs}`} className="btn btn-outline btn-sm">⬇ Export CSV / Excel</a>
      </div>
      <Flash sp={searchParams as any} />

      <form method="get" className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="q">Search</label>
          <input id="q" name="q" className="input" placeholder="Order ID, phone or name" defaultValue={filters.q} />
        </div>
        <div>
          <label className="label" htmlFor="from">From date</label>
          <input id="from" name="from" type="date" className="input" defaultValue={filters.from} />
        </div>
        <div>
          <label className="label" htmlFor="to">To date</label>
          <input id="to" name="to" type="date" className="input" defaultValue={filters.to} />
        </div>
        <div>
          <label className="label" htmlFor="status">Order status</label>
          <select id="status" name="status" className="input" defaultValue={filters.status ?? ''}>
            <option value="">All</option>
            {ORDER_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="pay_status">Payment status</label>
          <select id="pay_status" name="pay_status" className="input" defaultValue={filters.pay_status ?? ''}>
            <option value="">All</option>
            {PAY_STATUSES.map((s) => <option key={s} value={s}>{PAY_LABEL[s]}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="method">Payment method</label>
          <select id="method" name="method" className="input" defaultValue={filters.method ?? ''}>
            <option value="">All</option>
            {PAY_METHODS.map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="category">Category</label>
          <select id="category" name="category" className="input" defaultValue={filters.category ?? ''}>
            <option value="">All</option>
            <option value="cakes">Cake</option>
            <option value="candles">Candle</option>
            <option value="wines">Wine</option>
          </select>
        </div>
        <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
          <button className="btn btn-primary btn-sm">Apply filters</button>
          <Link href="/admin/orders" className="btn btn-outline btn-sm">Reset</Link>
        </div>
      </form>

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">Could not load orders: {error.message}</p>}

      <div className="card overflow-hidden">
        {orders.length === 0 ? (
          <p className="p-10 text-center text-sm text-stone-500">No orders match these filters.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px]">
              <thead className="bg-stone-50">
                <tr>
                  <th className="th">Order</th>
                  <th className="th"><Link href={sortLink('date')}>Date{arrow('date')}</Link></th>
                  <th className="th">Customer</th>
                  <th className="th">Products</th>
                  <th className="th">Qty</th>
                  <th className="th"><Link href={sortLink('amount')}>Amount{arrow('amount')}</Link></th>
                  <th className="th">Order status</th>
                  <th className="th">Payment</th>
                  <th className="th">Delivery</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {orders.map((o) => {
                  const pay = first<any>(o.payments);
                  const items = (o.order_items ?? []) as any[];
                  return (
                    <tr key={o.id} className="hover:bg-stone-50">
                      <td className="td"><Link href={`/admin/orders/${o.id}`} className="font-semibold text-wine-700 hover:underline">{o.order_no}</Link></td>
                      <td className="td whitespace-nowrap text-stone-600">{formatDateTime(o.created_at)}</td>
                      <td className="td">
                        <p className="font-medium">{o.customer_name || '—'}</p>
                        <p className="text-xs text-stone-500">{o.customer_phone}</p>
                      </td>
                      <td className="td">
                        {items.map((i) => (
                          <p key={i.id}>{i.product_name}{i.variant ? ` (${i.variant})` : ''}</p>
                        ))}
                      </td>
                      <td className="td">{items.reduce((s, i) => s + i.qty, 0)}</td>
                      <td className="td whitespace-nowrap font-semibold">{inr(o.total)}</td>
                      <td className="td"><span className={`badge ${STATUS_COLOR[o.status]}`}>{STATUS_LABEL[o.status]}</span></td>
                      <td className="td">
                        <span className={`badge ${PAY_COLOR[pay?.status ?? 'unpaid']}`}>{PAY_LABEL[pay?.status ?? 'unpaid']}</span>
                        {pay?.method && <p className="mt-1 text-xs text-stone-500">{METHOD_LABEL[pay.method]}</p>}
                      </td>
                      <td className="td whitespace-nowrap text-stone-600">{o.delivery_date ? formatDate(o.delivery_date) : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {pages > 1 && (
        <nav aria-label="Pagination" className="flex items-center justify-between text-sm">
          <span className="text-stone-500">Page {page} of {pages}</span>
          <div className="flex gap-2">
            {page > 1 && <Link className="btn btn-outline btn-sm" href={`/admin/orders?${qs({ page: page - 1 })}`}>← Previous</Link>}
            {page < pages && <Link className="btn btn-outline btn-sm" href={`/admin/orders?${qs({ page: page + 1 })}`}>Next →</Link>}
          </div>
        </nav>
      )}
    </div>
  );
}
