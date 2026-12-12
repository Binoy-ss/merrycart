import { db } from '@/lib/supabase/admin';
import { getSettings } from '@/lib/settings';
import { isAgeVerified } from '@/lib/session';
import { effectivePrice } from '@/lib/utils';
import type { Category, Product, Settings } from '@/lib/types';

const PRODUCT_SELECT = '*, category:categories(*), images:product_images(*), variants:product_variants(*)';

function normalize(p: any): Product {
  const images = [...(p.images ?? [])].sort((a: any, b: any) => a.sort_order - b.sort_order);
  const variants = [...(p.variants ?? [])].sort((a: any, b: any) => a.sort_order - b.sort_order);
  return { ...p, images, variants, tags: p.tags ?? [] } as Product;
}

export function mainImage(p: Product): string | null {
  return (p.images.find((i) => i.is_main) ?? p.images[0])?.url ?? null;
}

/** Categories visible on the storefront (wine hidden when switched off in Settings). */
export async function getCategories(): Promise<Category[]> {
  const settings = await getSettings();
  try {
    const { data, error } = await db().from('categories').select('*').eq('is_active', true).order('sort_order').order('name');
    if (error) throw error;
    return ((data ?? []) as Category[]).filter((c) => settings.wine_enabled || !c.age_restricted);
  } catch (error) {
    console.error('[catalog] could not load categories', error);
    return [];
  }
}

export function isGated(cat: Category | null | undefined, settings: Settings, verified: boolean) {
  return !!cat && cat.age_restricted && settings.age_gate_enabled && !verified;
}

export type ListOptions = {
  category?: string;
  q?: string;
  min?: number;
  max?: number;
  sort?: string;
  featured?: boolean;
  limit?: number;
};

/** Storefront product list. Age-restricted products are only returned after age verification. */
export async function listProducts(opts: ListOptions = {}): Promise<Product[]> {
  const [settings, categories] = await Promise.all([getSettings(), getCategories()]);
  const verified = isAgeVerified();
  const allowed = new Set(categories.filter((c) => !isGated(c, settings, verified)).map((c) => c.id));

  let data: any[] | null = null;
  try {
    const result = await db().from('products').select(PRODUCT_SELECT).neq('status', 'hidden').limit(500);
    if (result.error) throw result.error;
    data = result.data;
  } catch (error) {
    console.error('[catalog] could not load products', error);
  }
  let list = ((data ?? []) as any[]).map(normalize).filter((p) => p.category_id && allowed.has(p.category_id));

  if (opts.category) list = list.filter((p) => p.category?.slug === opts.category);
  if (opts.featured) list = list.filter((p) => p.featured);
  if (opts.q) {
    const q = opts.q.toLowerCase();
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q)),
    );
  }
  if (opts.min != null) list = list.filter((p) => effectivePrice(p) >= opts.min!);
  if (opts.max != null) list = list.filter((p) => effectivePrice(p) <= opts.max!);

  switch (opts.sort) {
    case 'price_asc':
      list.sort((a, b) => effectivePrice(a) - effectivePrice(b));
      break;
    case 'price_desc':
      list.sort((a, b) => effectivePrice(b) - effectivePrice(a));
      break;
    default:
      list.sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
  }
  return opts.limit ? list.slice(0, opts.limit) : list;
}

/** Single product (ignores age gate, the page decides whether to show the gate). */
export async function getProduct(slug: string): Promise<Product | null> {
  const settings = await getSettings();
  try {
    const { data, error } = await db().from('products').select(PRODUCT_SELECT).eq('slug', slug).neq('status', 'hidden').maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const p = normalize(data);
    if (!p.category || !p.category.is_active) return null;
    if (p.category.age_restricted && !settings.wine_enabled) return null;
    return p;
  } catch (error) {
    console.error('[catalog] could not load product', error);
    return null;
  }
}
