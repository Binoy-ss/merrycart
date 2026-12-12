import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { db } from '@/lib/supabase/admin';
import {
  METHOD_LABEL, ORDER_STATUSES, PAY_COLOR, PAY_LABEL, PAY_METHODS, PAY_STATUSES, STATUS_COLOR, STATUS_LABEL,
} from '@/lib/orders';
import { first, formatDate, formatDateTime, inr, phoneDigits } from '@/lib/utils';
import Flash from '@/components/admin/Flash';
import { markPaymentReceived, savePayment, updateOrderDetails, updateOrderStatus } from '../actions';

export const dynamic = 'force-dynamic';

export default async function OrderDetail({ params, searchParams }: { params: { id: string }; searchParams: { saved?: string; error?: string } }) {
  await requireAdmin('orders');
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) notFound();
  const supabase = db();

  const [{ data: order }, { data: history }] = await Promise.all([
    supabase.from('orders').select('*, order_items(*), payments(*)').eq('id', params.id).maybeSingle(),
    supabase.from('order_status_history').select('*').eq('order_id', params.id).order('created_at'),
  ]);
  if (!order) notFound();

  const pay = first<any>(order.payments);
  const paid = Number(pay?.amount_paid ?? 0);
  const balance = Math.max(0, Number(order.total) - paid);
  let proofUrl: string | null = null;
  if (pay?.proof_url) {
    const { data } = await supabase.storage.from('payment-proofs').createSignedUrl(pay.proof_url, 300);
    proofUrl = data?.signedUrl ?? null;
  }
  const waText = encodeURIComponent(`Hi ${order.customer_name || ''}, regarding your order ${order.order_no}.`);
  const waLink = `https://wa.me/${phoneDigits(order.customer_phone)}?text=${waText}`;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/orders" className="text-sm text-wine-700 hover:underline">← All orders</Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl">{order.order_no}</h1>
            <span className={`badge ${STATUS_COLOR[order.status]}`}>{STATUS_LABEL[order.status]}</span>
            <span className={`badge ${PAY_COLOR[pay?.status ?? 'unpaid']}`}>{PAY_LABEL[pay?.status ?? 'unpaid']}</span>
          </div>
          <div className="flex gap-2">
            <a href={waLink} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">💬 Open WhatsApp chat</a>
            <Link href={`/admin/orders/${order.id}/print`} target="_blank" className="btn btn-outline btn-sm">🖨 Print slip</Link>
          </div>
        </div>
        <p className="mt-1 text-sm text-stone-500">Placed {formatDateTime(order.created_at)}</p>
      </div>
      <Flash sp={searchParams} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="card p-5">
            <h2 className="text-xl">Customer</h2>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="label">Name</dt><dd>{order.customer_name || '—'}</dd></div>
              <div><dt className="label">Phone</dt><dd>{order.customer_phone}</dd></div>
            </dl>
          </section>

          <section className="card overflow-hidden">
            <h2 className="p-5 pb-2 text-xl">Items</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px]">
                <thead className="bg-stone-50"><tr><th className="th">Product</th><th className="th">Qty</th><th className="th">Price</th><th className="th text-right">Subtotal</th></tr></thead>
                <tbody className="divide-y divide-stone-100">
                  {(order.order_items ?? []).map((i: any) => (
                    <tr key={i.id}>
                      <td className="td">{i.product_name}{i.variant ? ` (${i.variant})` : ''}</td>
                      <td className="td">{i.qty}</td>
                      <td className="td">{inr(i.price)}</td>
                      <td className="td text-right">{inr(i.price * i.qty)}</td>
                    </tr>
                  ))}
                  <tr className="bg-stone-50"><td className="td font-semibold" colSpan={3}>Total</td><td className="td text-right text-base font-bold text-wine-800">{inr(order.total)}</td></tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="card p-5">
            <h2 className="text-xl">Delivery</h2>
            <form action={updateOrderDetails} className="mt-3 grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="id" value={order.id} />
              <div>
                <label className="label" htmlFor="delivery_date">Delivery date</label>
                <input id="delivery_date" name="delivery_date" type="date" className="input" defaultValue={order.delivery_date ?? ''} />
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="address">Delivery address</label>
                <textarea id="address" name="address" rows={2} className="input" defaultValue={order.address ?? ''} />
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="notes">Customer notes</label>
                <textarea id="notes" name="notes" rows={2} className="input" defaultValue={order.notes ?? ''} />
              </div>
              <div><button className="btn btn-outline btn-sm">Save delivery details</button></div>
            </form>
          </section>

          <section className="card p-5">
            <h2 className="text-xl">Payment</h2>
            <div className="mt-3 grid grid-cols-3 gap-3 text-center text-sm">
              <div className="rounded-xl bg-stone-50 p-3"><p className="label !mb-0">Total</p><p className="font-semibold">{inr(order.total)}</p></div>
              <div className="rounded-xl bg-emerald-50 p-3"><p className="label !mb-0">Paid</p><p className="font-semibold text-emerald-700">{inr(paid)}</p></div>
              <div className="rounded-xl bg-amber-50 p-3"><p className="label !mb-0">Balance</p><p className="font-semibold text-amber-700">{inr(balance)}</p></div>
            </div>

            {pay?.status !== 'paid' && (
              <form action={markPaymentReceived} className="mt-4 flex flex-wrap items-end gap-2">
                <input type="hidden" name="order_id" value={order.id} />
                <div>
                  <label className="label" htmlFor="quick_method">Received via</label>
                  <select id="quick_method" name="method" className="input" defaultValue={pay?.method ?? 'upi'}>
                    {PAY_METHODS.map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}</option>)}
                  </select>
                </div>
                <button className="btn btn-gold btn-sm">✓ Mark full payment received</button>
              </form>
            )}

            <form action={savePayment} className="mt-5 grid gap-3 border-t border-stone-100 pt-5 sm:grid-cols-2">
              <input type="hidden" name="order_id" value={order.id} />
              <div>
                <label className="label" htmlFor="method">Payment method</label>
                <select id="method" name="method" className="input" defaultValue={pay?.method ?? ''}>
                  <option value="">Not set</option>
                  {PAY_METHODS.map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="status">Payment status</label>
                <select id="status" name="status" className="input" defaultValue={pay?.status ?? 'unpaid'}>
                  {PAY_STATUSES.map((s) => <option key={s} value={s}>{PAY_LABEL[s]}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="amount_paid">Amount paid ₹</label>
                <input id="amount_paid" name="amount_paid" type="number" min="0" step="0.01" className="input" defaultValue={paid} />
              </div>
              <div>
                <label className="label" htmlFor="refund_amount">Refunded ₹</label>
                <input id="refund_amount" name="refund_amount" type="number" min="0" step="0.01" className="input" defaultValue={Number(pay?.refund_amount ?? 0)} />
              </div>
              <div>
                <label className="label" htmlFor="reference_no">Transaction / UPI reference</label>
                <input id="reference_no" name="reference_no" maxLength={80} className="input" defaultValue={pay?.reference_no ?? ''} />
              </div>
              <div>
                <label className="label" htmlFor="paid_at">Payment date</label>
                <input id="paid_at" name="paid_at" type="date" className="input" defaultValue={pay?.paid_at ? new Date(new Date(pay.paid_at).getTime() + 5.5 * 3600_000).toISOString().slice(0, 10) : ''} />
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="pnotes">Payment notes</label>
                <textarea id="pnotes" name="notes" rows={2} maxLength={500} className="input" defaultValue={pay?.notes ?? ''} />
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="proof">Payment proof (screenshot / PDF)</label>
                <input id="proof" name="proof" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="input" />
                {proofUrl && (
                  <p className="mt-2 flex items-center gap-4 text-sm">
                    <a href={proofUrl} target="_blank" rel="noopener noreferrer" className="text-wine-700 underline">View current proof</a>
                    <label className="flex items-center gap-1 text-stone-600"><input type="checkbox" name="remove_proof" value="1" /> remove</label>
                  </p>
                )}
              </div>
              <div><button className="btn btn-primary btn-sm">Save payment details</button></div>
            </form>
          </section>
        </div>

        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="text-xl">Update status</h2>
            <form action={updateOrderStatus} className="mt-3 space-y-3">
              <input type="hidden" name="id" value={order.id} />
              <div>
                <label className="label" htmlFor="st">New status</label>
                <select id="st" name="status" className="input" defaultValue={order.status}>
                  {ORDER_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="note">Note (optional)</label>
                <input id="note" name="note" maxLength={300} className="input" placeholder="e.g. Customer confirmed on WhatsApp" />
              </div>
              <button className="btn btn-primary btn-sm w-full">Update status</button>
            </form>
            <p className="mt-3 text-xs text-stone-500">Stock is deducted when an order moves past Pending and returned if it is cancelled.</p>
          </section>

          <section className="card p-5">
            <h2 className="text-xl">Timeline</h2>
            <ol className="mt-4 space-y-4 border-l-2 border-gold-200 pl-4">
              {(history ?? []).map((h: any) => (
                <li key={h.id} className="relative">
                  <span className="absolute -left-[1.4rem] top-1 h-3 w-3 rounded-full bg-wine-700 ring-4 ring-white" />
                  <p className="text-sm font-semibold">{STATUS_LABEL[h.status] ?? h.status}</p>
                  <p className="text-xs text-stone-500">{formatDateTime(h.created_at)} · {h.changed_by === 'customer' ? 'Customer' : h.changed_by}</p>
                  {h.note && <p className="mt-0.5 text-sm text-stone-600">{h.note}</p>}
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}
