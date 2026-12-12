import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getProduct, isGated, mainImage } from '@/lib/catalog';
import { getSettings } from '@/lib/settings';
import { getCurrentUser } from '@/lib/auth';
import { getSession, isAgeVerified } from '@/lib/session';
import { legalAge } from '@/lib/age';
import { effectivePrice, inr } from '@/lib/utils';
import Gallery from '@/components/Gallery';
import BuyPanel from '@/components/BuyPanel';
import AgeGate from '@/components/AgeGate';
import { categoryEmoji } from '@/components/categoryIcon';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const p = await getProduct(params.slug);
  if (!p) return { title: 'Product not found' };
  // never put age-restricted product details in search snippets
  if (p.category?.age_restricted) return { title: p.name, robots: { index: false } };
  const img = mainImage(p);
  return {
    title: p.name,
    description: p.description.slice(0, 155),
    openGraph: { title: p.name, description: p.description.slice(0, 155), images: img ? [img] : undefined },
  };
}

export default async function ProductPage({ params }: { params: { slug: string } }) {
  const [p, settings] = await Promise.all([getProduct(params.slug), getSettings()]);
  if (!p) notFound();

  if (isGated(p.category, settings, isAgeVerified())) return <AgeGate legalAge={legalAge()} />;

  const [user, session] = await Promise.all([getCurrentUser().catch(() => null), getSession()]);
  const price = effectivePrice(p);
  const hasDiscount = price < p.price;
  const soldOut = p.status === 'out_of_stock' || p.stock <= 0;
  const lowStock = !soldOut && p.stock <= settings.low_stock_threshold;
  const images = p.images.map((i) => i.url);

  return (
    <div className="container-page py-8 sm:py-12">
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-stone-500">
        <Link href="/" className="hover:text-wine-700">Home</Link> /{' '}
        {p.category && <><Link href={`/shop?category=${p.category.slug}`} className="hover:text-wine-700">{p.category.name}</Link> / </>}
        <span className="text-stone-700">{p.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <Gallery images={images} name={p.name} fallback={categoryEmoji(p.category?.slug)} />

        <div>
          {p.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {p.tags.map((t) => <span key={t} className="badge bg-wine-50 text-wine-700">{t}</span>)}
            </div>
          )}
          <h1 className="mt-3 text-3xl sm:text-4xl">{p.name}</h1>

          <div className="mt-3 flex items-baseline gap-3">
            <span className="font-serif text-3xl font-semibold text-wine-800">{inr(price)}</span>
            {hasDiscount && <span className="text-lg text-stone-400 line-through">{inr(p.price)}</span>}
            {hasDiscount && <span className="badge bg-gold-200 text-wine-900">{Math.round(((p.price - price) / p.price) * 100)}% off</span>}
          </div>

          <p className={`mt-2 text-sm font-medium ${soldOut ? 'text-red-600' : lowStock ? 'text-amber-700' : 'text-emerald-700'}`}>
            {soldOut ? 'Out of stock' : lowStock ? `Only ${p.stock} left` : 'In stock'}
          </p>

          <p className="mt-5 whitespace-pre-line leading-relaxed text-stone-700">{p.description}</p>

          {p.category?.age_restricted && (
            <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Wine is sold to customers of legal age ({legalAge()}+) only. Subject to local licensing laws. Delivery may require ID on receipt.
            </p>
          )}

          <hr className="my-6 border-stone-200" />

          <BuyPanel
            productId={p.id}
            slug={p.slug}
            basePrice={price}
            variants={p.variants.map((v) => ({ id: v.id, label: v.label, price: Number(v.price) }))}
            stock={p.stock}
            soldOut={soldOut}
            loggedIn={!!user}
            defaultAddress={session?.verified ? user?.address ?? '' : ''}
          />
        </div>
      </div>
    </div>
  );
}
