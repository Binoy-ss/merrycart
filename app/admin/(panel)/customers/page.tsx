import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { db } from '@/lib/supabase/admin';
import { formatDate, inr } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function CustomersPage({ searchParams }: { searchParams: { q?: string } }) {
  await requireAdmin('customers');
  const supabase = db();

  let uq = supabase.from('users').select('id, phone, name, created_at').order('created_at', { ascending: false }).limit(500);
  if (searchParams.q) {
    const s = searchParams.q.replace(/[,()%*\\]/g, ' ').trim().slice(0, 40);
    if (s) uq = uq.or(`name.ilike.%${s}%,phone.ilike.%${s}%`);
  }
  const [{ data: users }, { data: orders }] = await Promise.all([
    uq,
    supabase.from('orders').select('user_id, total, created_at, status').not('user_id', 'is', null).neq('status', 'cancelled').limit(20000),
  ]);

  const agg = new Map<string, { n: number; spent: number; last: string }>();
  for (const o of (orders ?? []) as any[]) {
    const a = agg.get(o.user_id) ?? { n: 0, spent: 0, last: '' };
    a.n += 1;
    a.spent += Number(o.total);
    if (o.created_at > a.last) a.last = o.created_at;
    agg.set(o.user_id, a);
  }
  const rows = ((users ?? []) as any[]).map((u) => ({ ...u, ...(agg.get(u.id) ?? { n: 0, spent: 0, last: '' }) }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl">Customers</h1>
        <p className="text-sm text-stone-500">Everyone who has logged in with their mobile number. Cancelled orders are not counted.</p>
      </div>
      <form method="get" className="card flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-[14rem] flex-1"><label className="label" htmlFor="q">Search</label><input id="q" name="q" className="input" placeholder="Name or phone" defaultValue={searchParams.q} /></div>
        <button className="btn btn-primary btn-sm">Search</button>
        <Link href="/admin/customers" className="btn btn-outline btn-sm">Reset</Link>
      </form>

      <div className="card overflow-hidden">
        {rows.length === 0 ? (
          <p className="p-10 text-center text-sm text-stone-500">No customers found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead className="bg-stone-50"><tr><th className="th">Name</th><th className="th">Phone</th><th className="th">Orders</th><th className="th">Total spent</th><th className="th">Last order</th></tr></thead>
              <tbody className="divide-y divide-stone-100">
                {rows.map((u) => (
                  <tr key={u.id} className="hover:bg-stone-50">
                    <td className="td"><Link href={`/admin/customers/${u.id}`} className="font-medium text-wine-700 hover:underline">{u.name || 'No name'}</Link></td>
                    <td className="td">{u.phone}</td>
                    <td className="td">{u.n}</td>
                    <td className="td">{inr(u.spent)}</td>
                    <td className="td text-stone-500">{u.last ? formatDate(u.last) : '—'}</td>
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
