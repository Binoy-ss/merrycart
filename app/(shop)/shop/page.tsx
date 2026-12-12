import type { Metadata } from 'next';
import Link from 'next/link';
import { getCategories, isGated, listProducts } from '@/lib/catalog';
import { getSettings } from '@/lib/settings';
import { isAgeVerified } from '@/lib/session';
import { legalAge } from '@/lib/age';
import ProductCard from '@/components/ProductCard';
import AgeGate from '@/components/AgeGate';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Shop cakes, candles & wines' };

type SP = { category?: string; q?: string; min?: string; max?: string; sort?: string };

export default async function ShopPage({ searchParams }: { searchParams: SP }) {
  const [categories, settings] = await Promise.all([getCategories(), getSettings()]);
  const activeCat = categories.find((c) => c.slug === searchParams.category);

  if (activeCat && isGated(activeCat, settings, isAgeVerified())) {
    return <AgeGate legalAge={legalAge()} />;
  }

  const num = (v?: string) => (v && v.trim() !== '' && !isNaN(Number(v)) ? Number(v) : undefined);
  const products = await listProducts({
    category: activeCat?.slug,
    q: searchParams.q?.trim().slice(0, 80),
    min: num(searchParams.min),
    max: num(searchParams.max),
    sort: searchParams.sort,
  });

  const hasFilters = !!(searchParams.q || searchParams.min || searchParams.max || activeCat);
  const hiddenWines = !isAgeVerified() && settings.age_gate_enabled && categories.some((c) => c.age_restricted) && !activeCat;

  return (
    <div className="container-page py-10">
      <h1 className="text-3xl sm:text-4xl">{activeCat ? activeCat.name : 'All products'}</h1>

      <form method="get" className="card mt-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_0.7fr_0.7fr_1fr_auto]" role="search">
        <div>
          <label htmlFor="q" className="label">Search</label>
          <input id="q" name="q" className="input" defaultValue={searchParams.q ?? ''} placeholder="e.g. plum cake" />
        </div>
        <div>
          <label htmlFor="category" className="label">Category</label>
          <select id="category" name="category" className="input" defaultValue={activeCat?.slug ?? ''}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="min" className="label">Min ₹</label>
          <input id="min" name="min" type="number" min="0" className="input" defaultValue={searchParams.min ?? ''} />
        </div>
        <div>
          <label htmlFor="max" className="label">Max ₹</label>
          <input id="max" name="max" type="number" min="0" className="input" defaultValue={searchParams.max ?? ''} />
        </div>
        <div>
          <label htmlFor="sort" className="label">Sort by</label>
          <select id="sort" name="sort" className="input" defaultValue={searchParams.sort ?? 'new'}>
            <option value="new">Newest</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
          </select>
        </div>
        <div className="flex items-end gap-2">
          <button className="btn btn-primary">Apply</button>
          {hasFilters && <Link href="/shop" className="btn btn-outline">Reset</Link>}
        </div>
      </form>

      {hiddenWines && (
        <p className="mt-4 rounded-xl bg-wine-50 px-4 py-3 text-sm text-wine-800">
          🍷 Wines are shown after a quick age check. <Link className="font-semibold underline" href="/shop?category=wines">Verify your age</Link>
        </p>
      )}

      {products.length === 0 ? (
        <div className="mt-10 rounded-2xl bg-white p-12 text-center ring-1 ring-stone-200">
          <p className="text-4xl" aria-hidden>🔍</p>
          <p className="mt-2 font-serif text-xl text-wine-900">No products found</p>
          <p className="mt-1 text-sm text-stone-600">Try a different search or clear the filters.</p>
        </div>
      ) : (
        <>
          <p className="mt-6 text-sm text-stone-500">{products.length} product{products.length === 1 ? '' : 's'}</p>
          <div className="mt-3 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {products.map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
        </>
      )}
    </div>
  );
}
