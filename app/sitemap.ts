import type { MetadataRoute } from 'next';
import { db } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  const entries: MetadataRoute.Sitemap = [
    { url: base, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/shop`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/about`, changeFrequency: 'monthly', priority: 0.4 },
  ];
  try {
    // age-restricted (wine) products are left out of the sitemap on purpose
    const { data } = await db()
      .from('products')
      .select('slug, updated_at, category:categories(age_restricted, is_active)')
      .neq('status', 'hidden');
    for (const p of (data ?? []) as any[]) {
      const cat = Array.isArray(p.category) ? p.category[0] : p.category;
      if (!cat?.is_active || cat.age_restricted) continue;
      entries.push({ url: `${base}/product/${p.slug}`, lastModified: p.updated_at, changeFrequency: 'weekly', priority: 0.7 });
    }
  } catch {
    /* database not configured yet */
  }
  return entries;
}
