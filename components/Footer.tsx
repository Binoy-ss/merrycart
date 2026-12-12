import Link from 'next/link';
import { getSettings } from '@/lib/settings';
import { getCategories } from '@/lib/catalog';

export default async function Footer() {
  const [s, categories] = await Promise.all([getSettings(), getCategories()]);
  const waLink = s.whatsapp_number ? `https://wa.me/${s.whatsapp_number}` : null;

  return (
    <footer className="mt-20 bg-wine-950 text-wine-100">
      <div className="container-page grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-serif text-xl text-gold-300">{s.shop_name}</p>
          <p className="mt-2 text-sm text-wine-200/80">{s.tagline}</p>
        </div>
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-gold-300">Shop</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/shop" className="hover:text-white">All products</Link></li>
            {categories.map((c) => (
              <li key={c.id}><Link href={`/shop?category=${c.slug}`} className="hover:text-white">{c.name}</Link></li>
            ))}
            <li><Link href="/my-orders" className="hover:text-white">My orders</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-gold-300">Visit us</p>
          <address className="mt-3 space-y-1 text-sm not-italic text-wine-200/90">
            {s.address && <p>{s.address}</p>}
            {s.working_hours && <p>{s.working_hours}</p>}
            {s.phone && <p><a className="hover:text-white" href={`tel:${s.phone.replace(/\s/g, '')}`}>{s.phone}</a></p>}
          </address>
        </div>
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-gold-300">Order on WhatsApp</p>
          <p className="mt-3 text-sm text-wine-200/90">Pick a product, tap Buy Now and your order opens in WhatsApp.</p>
          {waLink && (
            <a href={waLink} target="_blank" rel="noopener noreferrer" className="btn btn-gold btn-sm mt-3">Chat with us</a>
          )}
        </div>
      </div>
      <div className="border-t border-wine-800">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-wine-300 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {s.shop_name}. All rights reserved.</p>
          {s.wine_enabled && <p>Wine sold to customers of legal age only. Subject to local licensing laws.</p>}
        </div>
      </div>
    </footer>
  );
}
