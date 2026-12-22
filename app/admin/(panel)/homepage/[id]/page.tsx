import Link from 'next/link';
import { notFound } from 'next/navigation';
import Flash from '@/components/admin/Flash';
import HomepageItemForm from '@/components/admin/HomepageItemForm';
import { requireAdmin } from '@/lib/auth';
import { getHomepageData } from '@/lib/homepage-menu';
import { DEFAULT_SECTIONS } from '@/lib/menu';
import { can } from '@/lib/permissions';
import { deleteHomepageItem, saveHomepageItem } from '../actions';

export const dynamic = 'force-dynamic';

export default async function HomepageItemPage({ params, searchParams }: { params: { id: string }; searchParams: { error?: string; saved?: string } }) {
  const admin = await requireAdmin('products');
  const { items, sections } = await getHomepageData();
  const item = params.id === 'new' ? null : items.find((entry) => entry.id === params.id);
  if (params.id !== 'new' && !item) notFound();

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link href="/admin/homepage" className="text-sm text-wine-700 hover:underline">← Homepage grids</Link>
        <h1 className="mt-1 text-3xl">{item ? 'Edit homepage item' : 'Add homepage item'}</h1>
      </div>
      <Flash sp={searchParams} />
      <HomepageItemForm item={item} sections={[...DEFAULT_SECTIONS, ...sections]} action={saveHomepageItem} />
      {item && can(admin.role, 'products_delete') && (
        <form action={deleteHomepageItem} className="card border border-red-200 p-5">
          <input type="hidden" name="id" value={item.id} />
          <p className="text-sm text-stone-600">Remove this item from the homepage. Existing orders are not changed.</p>
          <button className="btn btn-danger btn-sm mt-3">Remove item</button>
        </form>
      )}
    </div>
  );
}
