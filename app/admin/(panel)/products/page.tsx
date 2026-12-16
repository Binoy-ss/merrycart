import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { db } from '@/lib/supabase/admin';
import { effectivePrice, inr } from '@/lib/utils';
import Flash from '@/components/admin/Flash';
import { bulkProducts } from './actions';

export const dynamic = 'force-dynamic';

const STATUS: Record<string, string> = {
  active: 'bg-emerald-100 text-emerald-800',
  hidden: 'bg-stone-200 text-stone-600',
  out_of_stock: 'bg-red-100 text-red-700',
};

export default async function ProductsPage({ searchParams }: { searchParams: { q?: string; category?: string; status?: string; saved?: string; error?: string } }) {
  const admin = await requireAdmin('products');
  const supabase = db();
  const { data: cats } = await supabase.from('categories').select('id, name').order('sort_order');

  let q = supabase
    .from('products')
    .select('id, name, price, discount_price, stock, status, featured, sku, category:categories(name), images:product_images(url, sort_order), variants:product_variants(id)')
    .order('created_at', { ascending: false })
    .limit(300);
  if (searchParams.category) q = q.eq('category_id', searchParams.category);
  if (searchParams.status) q = q.eq('status', searchParams.status);
  if (searchParams.q) {
    const s = searchParams.q.replace(/[,()%*\\]/g, ' ').trim().slice(0, 60);
    if (s) q = q.or(`name.ilike.%${s}%,sku.ilike.%${s}%`);
  }
  const { data } = await q;
  const products = (data ?? []) as any[];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Products</h1>
          <p className="text-sm text-stone-500">Changes update the shop catalogue. Edit homepage items under <Link href="/admin/homepage" className="text-wine-700 underline">Homepage grids</Link>.</p>
        </div>
        <Link href="/admin/products/new" className="btn btn-primary">+ Add product</Link>
      </div>
      <Flash sp={searchParams} />

      <form method="get" className="card grid gap-3 p-4 sm:grid-cols-4">
        <div className="sm:col-span-2"><label className="label" htmlFor="q">Search</label><input id="q" name="q" className="input" placeholder="Name or SKU" defaultValue={searchParams.q} /></div>
        <div>
          <label className="label" htmlFor="category">Category</label>
          <select id="category" name="category" className="input" defaultValue={searchParams.category ?? ''}>
            <option value="">All</option>
            {(cats ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="status">Status</label>
          <select id="status" name="status" className="input" defaultValue={searchParams.status ?? ''}>
            <option value="">All</option><option value="active">Active</option><option value="hidden">Hidden</option><option value="out_of_stock">Out of stock</option>
          </select>
        </div>
        <div className="flex gap-2 sm:col-span-4"><button className="btn btn-primary btn-sm">Filter</button><Link href="/admin/products" className="btn btn-outline btn-sm">Reset</Link></div>
      </form>

      <form action={bulkProducts} className="card overflow-hidden">
        <div className="flex flex-wrap items-end gap-2 border-b border-stone-100 bg-stone-50 p-3">
          <div>
            <label className="label" htmlFor="op">Bulk action on selected</label>
            <select id="op" name="op" className="input !py-2" defaultValue="">
              <option value="" disabled>Choose…</option>
              <option value="hide">Hide</option>
              <option value="activate">Make active</option>
              <option value="out_of_stock">Mark out of stock</option>
              <option value="category">Change category →</option>
              <option value="price_set">Set price to ₹ →</option>
              <option value="price_percent">Change price by % →</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="bulk_cat">Category</label>
            <select id="bulk_cat" name="category_id" className="input !py-2" defaultValue="">
              <option value="">—</option>
              {(cats ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="bulk_val">Value</label>
            <input id="bulk_val" name="value" type="number" step="0.01" className="input !w-28 !py-2" placeholder="e.g. 10" />
          </div>
          <button className="btn btn-outline btn-sm">Apply</button>
        </div>

        {products.length === 0 ? (
          <p className="p-10 text-center text-sm text-stone-500">No products found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead>
                <tr><th className="th w-8"><span className="sr-only">Select</span></th><th className="th">Product</th><th className="th">Category</th><th className="th">Price</th><th className="th">Stock</th><th className="th">Status</th><th className="th" /></tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {products.map((p) => {
                  const img = [...(p.images ?? [])].sort((a: any, b: any) => a.sort_order - b.sort_order)[0]?.url;
                  const cat = Array.isArray(p.category) ? p.category[0] : p.category;
                  return (
                    <tr key={p.id} className="hover:bg-stone-50">
                      <td className="td"><input type="checkbox" name="ids" value={p.id} aria-label={`Select ${p.name}`} className="h-4 w-4 accent-wine-700" /></td>
                      <td className="td">
                        <div className="flex items-center gap-3">
                          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-cream-100">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {img ? <img src={img} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center text-xl">🎁</span>}
                          </div>
                          <div>
                            <Link href={`/admin/products/${p.id}`} className="font-medium text-wine-700 hover:underline">{p.name}</Link>
                            <p className="text-xs text-stone-500">{p.sku || 'No SKU'}{p.featured ? ' · ⭐ Featured' : ''}{p.variants?.length ? ` · ${p.variants.length} variants` : ''}</p>
                          </div>
                        </div>
                      </td>
                      <td className="td">{cat?.name ?? '—'}</td>
                      <td className="td">{inr(effectivePrice(p))}{p.discount_price != null && <span className="ml-1 text-xs text-stone-400 line-through">{inr(p.price)}</span>}</td>
                      <td className="td">{p.stock}</td>
                      <td className="td"><span className={`badge ${STATUS[p.status]}`}>{p.status.replace('_', ' ')}</span></td>
                      <td className="td text-right"><Link href={`/admin/products/${p.id}`} className="btn btn-outline btn-sm">Edit</Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </form>
      {!can(admin.role, 'products_delete') && <p className="text-xs text-stone-500">Only the owner can delete products.</p>}
    </div>
  );
}
