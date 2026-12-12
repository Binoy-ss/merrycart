'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { db } from '@/lib/supabase/admin';
import { done, fail } from '@/lib/flash';
import { slugify } from '@/lib/utils';

const P = '/admin/categories';
const uuid = z.string().uuid();
const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();

export async function addCategory(fd: FormData) {
  await requireAdmin('categories');
  const name = str(fd, 'name').slice(0, 60);
  if (name.length < 2) fail(P, 'Enter a category name.');
  const supabase = db();
  const base = slugify(name);
  let slug = base;
  for (let n = 2; n < 30; n++) {
    const { data } = await supabase.from('categories').select('id').eq('slug', slug).maybeSingle();
    if (!data) break;
    slug = `${base}-${n}`;
  }
  const { data: last } = await supabase.from('categories').select('sort_order').order('sort_order', { ascending: false }).limit(1).maybeSingle();
  const { error } = await supabase.from('categories').insert({
    name, slug, sort_order: (last?.sort_order ?? 0) + 1, age_restricted: fd.get('age_restricted') === 'on',
  });
  if (error) fail(P, 'Could not add the category.');
  revalidatePath('/', 'layout');
  done(P, 'Category added.');
}

export async function updateCategory(fd: FormData) {
  await requireAdmin('categories');
  const id = uuid.safeParse(str(fd, 'id'));
  if (!id.success) fail(P, 'Invalid category.');
  const name = str(fd, 'name').slice(0, 60);
  if (name.length < 2) fail(P, 'Enter a category name.');
  const order = Number(str(fd, 'sort_order'));
  const { error } = await db()
    .from('categories')
    .update({
      name,
      sort_order: Number.isFinite(order) ? Math.trunc(order) : 0,
      is_active: fd.get('is_active') === 'on',
    })
    .eq('id', id.data);
  if (error) fail(P, 'Could not save the category.');
  revalidatePath('/', 'layout');
  done(P, 'Category saved.');
}

export async function deleteCategory(fd: FormData) {
  await requireAdmin('categories');
  const id = uuid.safeParse(str(fd, 'id'));
  if (!id.success) fail(P, 'Invalid category.');
  const supabase = db();
  const { count } = await supabase.from('products').select('id', { count: 'exact', head: true }).eq('category_id', id.data);
  if ((count ?? 0) > 0) fail(P, 'Move or delete the products in this category first.');
  await supabase.from('categories').delete().eq('id', id.data);
  revalidatePath('/', 'layout');
  done(P, 'Category deleted.');
}
