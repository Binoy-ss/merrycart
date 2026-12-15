import Link from 'next/link';
import { getCategories } from '@/lib/catalog';
import { CartButton } from '@/components/Storefront';
import { getHomepageMenuForDisplay } from '@/lib/homepage-menu';
import { getSettings } from '@/lib/settings';

export default async function Header() {
  const [categories, menu, settings] = await Promise.all([getCategories(), getHomepageMenuForDisplay(), getSettings()]);

  return (
    <header className="sticky top-0 z-40 border-b border-gold-200/60 bg-cream-50/95 backdrop-blur">
      <div className="container-page flex h-16 items-center gap-4">
        <Link href="/" className="flex items-center gap-2 text-xl font-bold text-wine-800">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/Assets/logo.png" alt="Merry Cart" className="h-12 w-auto object-contain" />
        </Link>

        <nav aria-label="Main" className="ml-2 hidden items-center gap-1 md:flex">
          {categories.map((c) => (
            <Link key={c.id} href={`/shop?category=${c.slug}`} className="rounded-full px-3 py-1.5 text-sm font-medium text-stone-700 hover:bg-wine-50 hover:text-wine-800">
              {c.name}
            </Link>
          ))}
          <Link href="/about" className="rounded-full px-3 py-1.5 text-sm font-medium text-stone-700 hover:bg-wine-50 hover:text-wine-800">
            Contact
          </Link>
        </nav>

        <form action="/shop" className="ml-auto hidden flex-1 max-w-xs lg:block" role="search">
          <label htmlFor="site-search" className="sr-only">Search products</label>
          <input id="site-search" name="q" type="search" placeholder="Search cakes, candles, wines…" className="input !rounded-full !py-2" />
        </form>

        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <CartButton items={(menu ?? []).filter((item) => settings.wine_enabled || item.kind !== 'wines')} menuAvailable={menu !== null} />
        </div>
      </div>

      {/* mobile nav */}
      <nav aria-label="Categories" className="container-page flex gap-2 overflow-x-auto pb-2 md:hidden">
        <Link href="/shop" className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-medium text-stone-700 ring-1 ring-stone-200">All</Link>
        {categories.map((c) => (
          <Link key={c.id} href={`/shop?category=${c.slug}`} className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-medium text-stone-700 ring-1 ring-stone-200">
            {c.name}
          </Link>
        ))}
        <Link href="/about" className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-medium text-stone-700 ring-1 ring-stone-200">Contact</Link>
      </nav>
    </header>
  );
}
