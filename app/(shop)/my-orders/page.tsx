import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { getSession } from '@/lib/session';
import OtpLogin from '@/components/OtpLogin';
import { db } from '@/lib/supabase/admin';
import { getSettings } from '@/lib/settings';
import { PAY_COLOR, PAY_LABEL, STATUS_COLOR, STATUS_LABEL } from '@/lib/orders';
import { first, formatDate, formatDateTime, inr } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'My orders', robots: { index: false } };

export default async function MyOrdersPage() {
  const user = await getCurrentUser().catch(() => null);
  if (!user) redirect('/login?next=/my-orders');
  // quick sign-up does not prove the number belongs to you, so order history needs an OTP
  if (!(await getSession())?.verified) {
    return (
      <div className="container-page py-12">
        <p className="mx-auto mb-4 max-w-md text-center text-sm text-stone-600">For your privacy, confirm your mobile number with a one-time code to see your orders.</p>
        <OtpLogin purpose="customer" next="/my-orders" />
      </div>
    );
  }

  const [settings, { data }] = await Promise.all([
    getSettings(),
    db()
      .from('orders')
      .select('id, order_no, created_at, status, total, delivery_date, order_items(product_name, variant, qty, price), payments(status, amount_paid)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(100),
  ]);
  const orders = (data ?? []) as any[];

  return (
    <div className="container-page max-w-3xl py-10">
      <h1 className="text-3xl">My orders</h1>
      <p className="mt-1 text-sm text-stone-600">Logged in as {user.name ? `${user.name} · ` : ''}{user.phone}</p>

      {orders.length === 0 ? (
        <div className="card mt-8 p-10 text-center">
          <p className="text-4xl" aria-hidden>🛍️</p>
          <p className="mt-2 font-serif text-xl text-wine-900">No orders yet</p>
          <Link href="/shop" className="btn btn-primary mt-4">Start shopping</Link>
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {orders.map((o) => {
            const pay = first<any>(o.payments);
            const wa = settings.whatsapp_number
              ? `https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(`Hi, regarding my order ${o.order_no}.`)}`
              : null;
            return (
              <li key={o.id} className="card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-serif text-lg text-wine-900">{o.order_no}</p>
                  <div className="flex gap-2">
                    <span className={`badge ${STATUS_COLOR[o.status]}`}>{STATUS_LABEL[o.status]}</span>
                    <span className={`badge ${PAY_COLOR[pay?.status ?? 'unpaid']}`}>{PAY_LABEL[pay?.status ?? 'unpaid']}</span>
                  </div>
                </div>
                <ul className="mt-3 space-y-1 text-sm text-stone-700">
                  {(o.order_items ?? []).map((i: any, idx: number) => (
                    <li key={idx}>{i.product_name}{i.variant ? ` (${i.variant})` : ''} × {i.qty}</li>
                  ))}
                </ul>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-stone-500">
                  <span>Placed {formatDateTime(o.created_at)}{o.delivery_date ? ` · Delivery ${formatDate(o.delivery_date)}` : ''}</span>
                  <span className="font-semibold text-wine-800">{inr(o.total)}</span>
                </div>
                {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm mt-3">Chat about this order</a>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
