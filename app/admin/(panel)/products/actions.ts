'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { db } from '@/lib/supabase/admin';
import { done, fail } from '@/lib/flash';
import { slugify } from '@/lib/utils';

const uuid = z.string().uuid();
const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();

function bust() {
  // storefront pages are dynamic, this also clears any cached fragments
  revalidatePath('/', 'layout');
}

function parseJson<T>(raw: string, schema: z.ZodType<T>, fallback: T): T {
  try {
    const r = schema.safeParse(JSON.parse(raw || 'null'));
    return r.success ? r.data : fallback;
  } catch {
    return fallback;
  }
}

const productSchema = z.object({
  name: z.string().min(2, 'Enter a product name.').max(120),
  category_id: z.string().uuid('Choose a category.'),
  description: z.string().max(3000),
  price: z.number().min(0, 'Enter a valid price.').max(10_000_000),
  discount_price: z.number().min(0).max(10_000_000).nullable(),
  stock: z.number().int().min(0).max(1_000_000),
  sku: z.string().max(40).nullable(),
  status: z.enum(['active', 'hidden', 'out_of_stock']),
});

export async function saveProduct(fd: FormData) {
  await requireAdmin('products');
  const id = str(fd, 'id');
  const back = id ? `/admin/products/${id}` : '/admin/products/new';

  const num = (k: string) => (str(fd, k) === '' ? null : Number(str(fd, k)));
  const parsed = productSchema.safeParse({
    name: str(fd, 'name'),
    category_id: str(fd, 'category_id'),
    description: str(fd, 'description'),
    price: num('price') ?? NaN,
    discount_price: num('discount_price'),
    stock: num('stock') ?? NaN,
    sku: str(fd, 'sku') || null,
    status: str(fd, 'status'),
  });
  if (!parsed.success) fail(back, parsed.error.issues[0]?.message || 'Please check the form.');
  const p = parsed.data;
  if (p.discount_price != null && p.discount_price >= p.price) fail(back, 'Discount price must be lower than the price.');

  const variants = parseJson(str(fd, 'variants'), z.array(z.object({ label: z.string().trim().min(1).max(40), price: z.coerce.number().min(0) })).max(30), []);
  const images = parseJson(str(fd, 'images'), z.array(z.string().url()).max(8), []);
  const tags = str(fd, 'tags').split(',').map((t) => t.trim()).filter(Boolean).slice(0, 12).map((t) => t.slice(0, 30));
  const featured = fd.get('featured') === 'on';

  const supabase = db();
  let productId = id;

  if (id) {
    if (!uuid.safeParse(id).success) fail('/admin/products', 'Invalid product.');
    const { error } = await supabase.from('products').update({ ...p, tags, featured }).eq('id', id);
    if (error) fail(back, 'Could not save the product.');
  } else {
    // unique slug
    const base = slugify(p.name);
    let slug = base;
    for (let n = 2; n < 50; n++) {
      const { data } = await supabase.from('products').select('id').eq('slug', slug).maybeSingle();
      if (!data) break;
      slug = `${base}-${n}`;
    }
    const { data, error } = await supabase.from('products').insert({ ...p, slug, tags, featured }).select('id').single();
    if (error || !data) fail(back, 'Could not create the product.');
    productId = data.id;
  }

  // replace variants and images
  await supabase.from('product_variants').delete().eq('product_id', productId);
  if (variants.length) {
    await supabase.from('product_variants').insert(variants.map((v, i) => ({ product_id: productId, label: v.label, price: v.price, sort_order: i })));
  }
  await supabase.from('product_images').delete().eq('product_id', productId);
  if (images.length) {
    await supabase.from('product_images').insert(images.map((url, i) => ({ product_id: productId, url, sort_order: i, is_main: i === 0 })));
  }

  bust();
  done('/admin/products', id ? 'Product saved. It is live on the website.' : 'Product created. It is live on the website.');
}

export async function deleteProduct(fd: FormData) {
  await requireAdmin('products_delete'); // owner only
  const id = uuid.safeParse(str(fd, 'id'));
  if (!id.success) fail('/admin/products', 'Invalid product.');
  const { error } = await db().from('products').delete().eq('id', id.data);
  if (error) fail('/admin/products', 'Could not delete the product.');
  bust();
  done('/admin/products', 'Product deleted.');
}

export async function bulkProducts(fd: FormData) {
  await requireAdmin('products');
  const ids = fd.getAll('ids').map(String).filter((v) => uuid.safeParse(v).success);
  if (ids.length === 0) fail('/admin/products', 'Select at least one product first.');
  const op = str(fd, 'op');
  const value = str(fd, 'value');
  const supabase = db();

  if (op === 'hide' || op === 'activate' || op === 'out_of_stock') {
    const status = op === 'hide' ? 'hidden' : op === 'activate' ? 'active' : 'out_of_stock';
    const { error } = await supabase.from('products').update({ status }).in('id', ids);
    if (error) fail('/admin/products', 'Bulk update failed.');
  } else if (op === 'category') {
    const cat = uuid.safeParse(str(fd, 'category_id'));
    if (!cat.success) fail('/admin/products', 'Choose a category.');
    const { error } = await supabase.from('products').update({ category_id: cat.data }).in('id', ids);
    if (error) fail('/admin/products', 'Bulk update failed.');
  } else if (op === 'price_set' || op === 'price_percent') {
    const n = Number(value);
    if (!Number.isFinite(n) || value === '') fail('/admin/products', 'Enter a number in the value box.');
    const { data: rows } = await supabase.from('products').select('id, price, discount_price').in('id', ids);
    for (const r of rows ?? []) {
      const price = op === 'price_set' ? n : Math.round(Number(r.price) * (1 + n / 100) * 100) / 100;
      if (price < 0) fail('/admin/products', 'Price cannot be negative.');
      const discount = r.discount_price != null && Number(r.discount_price) >= price ? null : r.discount_price;
      await supabase.from('products').update({ price, discount_price: discount }).eq('id', r.id);
    }
  } else {
    fail('/admin/products', 'Choose an action.');
  }
  bust();
  done('/admin/products', `${ids.length} product${ids.length === 1 ? '' : 's'} updated.`);
}
