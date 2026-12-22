import Link from 'next/link';
import Flash from '@/components/admin/Flash';
import { requireAdmin } from '@/lib/auth';
import { getHomepageData } from '@/lib/homepage-menu';
import { DEFAULT_SECTIONS } from '@/lib/menu';
import { can } from '@/lib/permissions';
import { inr } from '@/lib/utils';
import { deleteHomepageSection, saveHomepageSection } from './actions';

export const dynamic = 'force-dynamic';

export default async function HomepageMenuPage({ searchParams }: { searchParams: { saved?: string; error?: string } }) {
  const admin = await requireAdmin('products');
  const { items, sections: customSections } = await getHomepageData();
  const sections = [...DEFAULT_SECTIONS, ...customSections];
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
      <form action={saveHomepageSection} className="card flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-[12rem] flex-1">
          <label htmlFor="section-label" className="label">New section name</label>
          <input id="section-label" name="label" className="input" required maxLength={80} />
        </div>
        <div>
          <label htmlFor="section-kind" className="label">Product type</label>
          <select id="section-kind" name="kind" className="input">
            {DEFAULT_SECTIONS.map((section) => <option key={section.id} value={section.kind}>{section.label}</option>)}
          </select>
        </div>
        <button className="btn btn-outline">+ Add section</button>
      </form>
      {sections.map((section) => (
        <section key={section.id} className="card overflow-hidden">
          <div className="border-b border-stone-100 p-4">
            <h2 className="text-xl">{section.label}</h2>
            {customSections.some((custom) => custom.id === section.id) && (
              <div className="mt-3 space-y-3">
                <p className="text-sm text-stone-500">Product type: {DEFAULT_SECTIONS.find((entry) => entry.kind === section.kind)?.label}</p>
                <form action={saveHomepageSection} className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="id" value={section.id} />
                  <label className="text-sm">Section name
                    <input name="label" aria-label={`Rename ${section.label}`} className="input mt-1" required maxLength={80} defaultValue={section.label} />
                  </label>
                  <button className="btn btn-outline btn-sm">Rename</button>
                </form>
                {can(admin.role, 'products_delete') && (
                  <form action={deleteHomepageSection}>
                    <input type="hidden" name="id" value={section.id} />
                    <p className="text-sm text-stone-500">Removing this section moves its items to {DEFAULT_SECTIONS.find((entry) => entry.kind === section.kind)?.label}.</p>
                    <button className="btn btn-danger btn-sm mt-2">Remove section</button>
                  </form>
                )}
              </div>
            )}
          </div>
          {items.filter((item) => item.section === section.id).length === 0 && <p className="p-4 text-sm text-stone-500">No items in this section.</p>}
          <ul className="divide-y divide-stone-100">
            {items.filter((item) => item.section === section.id).map((item) => (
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
