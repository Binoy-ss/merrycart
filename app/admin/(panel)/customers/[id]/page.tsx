import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { db } from '@/lib/supabase/admin';
import { first, formatDate, formatDateTime, inr, phoneDigits } from '@/lib/utils';
import { PAY_COLOR, PAY_LABEL, STATUS_COLOR, STATUS_LABEL } from '@/lib/orders';

export const dynamic = 'force-dynamic';

export default async function CustomerDetail({ params }: { params: { id: string } }) {
  await requireAdmin('customers');
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) notFound();
  const supabase = db();
  const [{ data: user }, { data: orders }] = await Promise.all([
    supabase.from('users').select('*').eq('id', params.id).maybeSingle(),
    supabase
      .from('orders')
      .select('id, order_no, created_at, status, total, order_items(product_name, variant, qty), payments(status)')
      .eq('user_id', params.id)
      .order('created_at', { ascending: false })
      .limit(200),
  ]);
  if (!user) notFound();
  const list = (orders ?? []) as any[];
  const spent = list.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + Number(o.total), 0);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/customers" className="text-sm text-wine-700 hover:underline">← All customers</Link>
        <h1 className="mt-1 text-3xl">{user.name || 'Customer'}</h1>
      </div>

      <section className="card grid gap-4 p-5 text-sm sm:grid-cols-4">
        <div><p className="label">Phone</p><p>{user.phone}</p></div>
        <div className="sm:col-span-2"><p className="label">Address</p><p className="whitespace-pre-line">{user.address || '—'}</p></div>
        <div><p className="label">Customer since</p><p>{formatDate(user.created_at)}</p></div>
        <div><p className="label">Orders</p><p>{list.length}</p></div>
        <div><p className="label">Total spent</p><p className="font-semibold">{inr(spent)}</p></div>
        <div className="sm:col-span-2 self-end">
          <a href={`https://wa.me/${phoneDigits(user.phone)}`} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">💬 WhatsApp</a>
        </div>
      </section>

      <section className="card overflow-hidden">
        <h2 className="p-5 pb-2 text-xl">Order history</h2>
        {list.length === 0 ? (
          <p className="p-8 text-center text-sm text-stone-500">No orders yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <tbody className="divide-y divide-stone-100">
                {list.map((o) => {
                  const pay = first<any>(o.payments);
                  return (
                    <tr key={o.id} className="hover:bg-stone-50">
                      <td className="td"><Link href={`/admin/orders/${o.id}`} className="font-semibold text-wine-700 hover:underline">{o.order_no}</Link></td>
                      <td className="td text-stone-500">{formatDateTime(o.created_at)}</td>
                      <td className="td">{(o.order_items ?? []).map((i: any) => `${i.product_name}${i.variant ? ` (${i.variant})` : ''} ×${i.qty}`).join(', ')}</td>
                      <td className="td"><span className={`badge ${STATUS_COLOR[o.status]}`}>{STATUS_LABEL[o.status]}</span></td>
                      <td className="td"><span className={`badge ${PAY_COLOR[pay?.status ?? 'unpaid']}`}>{PAY_LABEL[pay?.status ?? 'unpaid']}</span></td>
                      <td className="td text-right font-semibold">{inr(o.total)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
