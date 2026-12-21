import { requireAdmin } from '@/lib/auth';
import { db } from '@/lib/supabase/admin';
import Flash from '@/components/admin/Flash';
import { addCategory, deleteCategory, updateCategory } from './actions';

export const dynamic = 'force-dynamic';

export default async function CategoriesPage({ searchParams }: { searchParams: { saved?: string; error?: string } }) {
  await requireAdmin('categories');
  const supabase = db();
  const { data } = await supabase.from('categories').select('*, products(count)').order('sort_order');
  const cats = (data ?? []) as any[];

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl">Categories</h1>
        <p className="text-sm text-stone-500">Rename, reorder or hide categories. To switch the Wines category on or off, use Settings.</p>
      </div>
      <Flash sp={searchParams} />

      <section className="card p-5">
        <h2 className="text-xl">Add a category</h2>
        <form action={addCategory} className="mt-3 flex flex-wrap items-end gap-3">
          <div className="min-w-[14rem] flex-1">
            <label className="label" htmlFor="name">Name</label>
            <input id="name" name="name" required maxLength={60} className="input" placeholder="e.g. Gift hampers" />
          </div>
          <label className="flex items-center gap-2 pb-2.5 text-sm"><input type="checkbox" name="age_restricted" className="accent-wine-700" /> Wine category (controlled by wine setting)</label>
          <button className="btn btn-primary btn-sm mb-0.5">Add</button>
        </form>
      </section>

      <section className="space-y-3">
        {cats.map((c) => {
          const count = c.products?.[0]?.count ?? 0;
          return (
            <div key={c.id} className="card p-4">
              <form action={updateCategory} className="flex flex-wrap items-end gap-3">
                <input type="hidden" name="id" value={c.id} />
                <div className="min-w-[12rem] flex-1">
                  <label className="label" htmlFor={`n-${c.id}`}>Name</label>
                  <input id={`n-${c.id}`} name="name" required maxLength={60} className="input" defaultValue={c.name} />
                </div>
                <div className="w-24">
                  <label className="label" htmlFor={`o-${c.id}`}>Order</label>
                  <input id={`o-${c.id}`} name="sort_order" type="number" className="input" defaultValue={c.sort_order} />
                </div>
                <label className="flex items-center gap-2 pb-2.5 text-sm"><input type="checkbox" name="is_active" defaultChecked={c.is_active} className="accent-wine-700" /> Visible</label>
                <button className="btn btn-outline btn-sm mb-0.5">Save</button>
              </form>
              <div className="mt-2 flex items-center justify-between text-xs text-stone-500">
                <span>/{c.slug} · {count} product{count === 1 ? '' : 's'}{c.age_restricted ? ' · wine category' : ''}</span>
                {count === 0 && (
                  <form action={deleteCategory}><input type="hidden" name="id" value={c.id} /><button className="text-red-600 underline">Delete</button></form>
                )}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
