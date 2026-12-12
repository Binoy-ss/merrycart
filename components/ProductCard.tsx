import Link from 'next/link';
import type { Product } from '@/lib/types';
import { mainImage } from '@/lib/catalog';
import { effectivePrice, inr } from '@/lib/utils';
import { categoryEmoji } from '@/components/categoryIcon';

export default function ProductCard({ p }: { p: Product }) {
  const img = mainImage(p);
  const price = effectivePrice(p);
  const hasDiscount = price < p.price;
  const soldOut = p.status === 'out_of_stock' || p.stock <= 0;
  const hasVariants = p.variants.length > 0;
  const fromPrice = hasVariants ? Math.min(...p.variants.map((v) => v.price)) : price;

  return (
    <Link
      href={`/product/${p.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-stone-200/70 transition hover:-translate-y-1 hover:shadow-soft"
    >
      <div className="relative aspect-square overflow-hidden bg-gradient-to-br from-cream-100 to-wine-50">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt={p.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-6xl opacity-70" aria-hidden>{categoryEmoji(p.category?.slug)}</div>
        )}
        {soldOut && <span className="badge absolute left-3 top-3 bg-stone-900/80 text-white">Out of stock</span>}
        {!soldOut && hasDiscount && !hasVariants && (
          <span className="badge absolute left-3 top-3 bg-gold-400 text-wine-950">Save {inr(p.price - price)}</span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        {p.tags[0] && <span className="badge w-fit bg-wine-50 text-wine-700">{p.tags[0]}</span>}
        <h3 className="font-serif text-lg leading-snug text-wine-900">{p.name}</h3>
        <div className="mt-auto flex items-baseline gap-2">
          <span className="text-lg font-semibold text-wine-800">
            {hasVariants && !hasDiscount ? 'From ' : ''}
            {inr(hasVariants ? fromPrice : price)}
          </span>
          {hasDiscount && !hasVariants && <span className="text-sm text-stone-400 line-through">{inr(p.price)}</span>}
        </div>
      </div>
    </Link>
  );
}
