import Link from 'next/link';
import Flash from '@/components/admin/Flash';
import { requireAdmin } from '@/lib/auth';
import { getHomepageMenu } from '@/lib/homepage-menu';
import { inr } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function HomepageMenuPage({ searchParams }: { searchParams: { saved?: string; error?: string } }) {
  await requireAdmin('products');
  const items = await getHomepageMenu();
  const sections = [
    { key: 'combos', label: 'Combo offers' },
    { key: 'cakes', label: 'Cakes' },
    { key: 'candles', label: 'Candles' },
    { key: 'wines', label: 'Wines' },
  ] as const;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Homepage grids</h1>
          <p className="text-sm text-stone-500">Edit the items shown on the homepage. These are separate from the shop catalogue.</p>
        </div>
        <Link href="/admin/homepage/new" className="btn btn-primary">+ Add item</Link>
      </div>
      <Flash sp={searchParams} />
      {sections.map((section) => (
        <section key={section.key} className="card overflow-hidden">
          <h2 className="border-b border-stone-100 p-4 text-xl">{section.label}</h2>
          {items.filter((item) => item.section === section.key).length === 0 && <p className="p-4 text-sm text-stone-500">No items in this section.</p>}
          <ul className="divide-y divide-stone-100">
            {items.filter((item) => item.section === section.key).map((item) => (
              <li key={item.id} className="flex items-center gap-3 p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.image} alt="" className="h-14 w-14 rounded object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{item.name}</p>
                  <p className="text-sm text-stone-500">{inr(item.offerPrice)}{item.kind === 'wines' ? ' · Wine' : ''}</p>
                </div>
                <Link href={`/admin/homepage/${item.id}`} className="btn btn-outline btn-sm">Edit</Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
