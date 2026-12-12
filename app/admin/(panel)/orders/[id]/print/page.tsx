import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { db } from '@/lib/supabase/admin';
import { getSettings } from '@/lib/settings';
import { METHOD_LABEL, PAY_LABEL, STATUS_LABEL } from '@/lib/orders';
import { first, formatDate, formatDateTime, inr } from '@/lib/utils';
import PrintButton from '@/components/admin/PrintButton';

export const dynamic = 'force-dynamic';

export default async function PrintOrder({ params }: { params: { id: string } }) {
  await requireAdmin('orders');
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) notFound();
  const [settings, { data: order }] = await Promise.all([
    getSettings(),
    db().from('orders').select('*, order_items(*), payments(*)').eq('id', params.id).maybeSingle(),
  ]);
  if (!order) notFound();
  const pay = first<any>(order.payments);
  const paid = Number(pay?.amount_paid ?? 0);

  return (
    <div className="mx-auto max-w-2xl rounded-2xl bg-white p-8 shadow-sm ring-1 ring-stone-200 print:shadow-none print:ring-0">
      <div className="no-print mb-6 flex justify-end"><PrintButton /></div>

      <header className="flex items-start justify-between border-b border-stone-200 pb-4">
        <div>
          <p className="font-serif text-2xl font-semibold text-wine-800">{settings.shop_name}</p>
          {settings.address && <p className="text-sm text-stone-600">{settings.address}</p>}
          {settings.phone && <p className="text-sm text-stone-600">{settings.phone}</p>}
        </div>
        <div className="text-right">
          <p className="text-xs uppercase tracking-wide text-stone-500">Order slip</p>
          <p className="font-serif text-xl">{order.order_no}</p>
          <p className="text-xs text-stone-500">{formatDateTime(order.created_at)}</p>
        </div>
      </header>

      <section className="mt-5 grid grid-cols-2 gap-4 text-sm">
        <div>
          <p className="label">Customer</p>
          <p className="font-medium">{order.customer_name || '—'}</p>
          <p>{order.customer_phone}</p>
        </div>
        <div>
          <p className="label">Delivery</p>
          <p>{order.delivery_date ? formatDate(order.delivery_date) : 'Date not set'}</p>
          <p className="whitespace-pre-line text-stone-600">{order.address || 'Address not set'}</p>
        </div>
      </section>

      <table className="mt-6 w-full text-sm">
        <thead>
          <tr className="border-b border-stone-300 text-left text-xs uppercase text-stone-500">
            <th className="py-2">Item</th><th className="py-2">Qty</th><th className="py-2">Price</th><th className="py-2 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {(order.order_items ?? []).map((i: any) => (
            <tr key={i.id} className="border-b border-stone-100">
              <td className="py-2">{i.product_name}{i.variant ? ` (${i.variant})` : ''}</td>
              <td className="py-2">{i.qty}</td>
              <td className="py-2">{inr(i.price)}</td>
              <td className="py-2 text-right">{inr(i.price * i.qty)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr><td colSpan={3} className="pt-3 text-right font-semibold">Total</td><td className="pt-3 text-right text-lg font-bold">{inr(order.total)}</td></tr>
          <tr><td colSpan={3} className="text-right text-stone-600">Paid</td><td className="text-right">{inr(paid)}</td></tr>
          <tr><td colSpan={3} className="text-right text-stone-600">Balance due</td><td className="text-right font-semibold">{inr(Math.max(0, Number(order.total) - paid))}</td></tr>
        </tfoot>
      </table>

      <section className="mt-6 grid grid-cols-2 gap-4 text-sm">
        <div><p className="label">Order status</p><p>{STATUS_LABEL[order.status]}</p></div>
        <div>
          <p className="label">Payment</p>
          <p>{PAY_LABEL[pay?.status ?? 'unpaid']}{pay?.method ? ` · ${METHOD_LABEL[pay.method]}` : ''}</p>
          {pay?.reference_no && <p className="text-xs text-stone-500">Ref: {pay.reference_no}</p>}
        </div>
      </section>
      {order.notes && <p className="mt-4 rounded-lg bg-stone-50 p-3 text-sm"><span className="font-semibold">Notes:</span> {order.notes}</p>}
      <p className="mt-8 text-center text-xs text-stone-400">Thank you for shopping with {settings.shop_name}</p>
    </div>
  );
}
