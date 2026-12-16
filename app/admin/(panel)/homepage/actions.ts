'use server';

import { randomUUID } from 'crypto';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth';
import { done, fail } from '@/lib/flash';
import { homepageImagesSchema, menuItemSchema, readHomepageMenu } from '@/lib/homepage-menu';
import type { MenuItem } from '@/lib/menu';
import { db } from '@/lib/supabase/admin';

const str = (fd: FormData, key: string) => String(fd.get(key) ?? '').trim();

async function updateMenu(change: (items: MenuItem[]) => MenuItem[]) {
  let current;
  try {
    current = await readHomepageMenu();
  } catch (error) {
    console.error('[homepage-menu] Could not load menu:', error);
    fail('/admin/homepage', 'Could not load the homepage menu. Please try again.');
  }
  const items = change(current.items);
  if (items.length > 300) fail('/admin/homepage', 'The homepage menu cannot exceed 300 items.');
  const supabase = db();
  if (current.stored) {
    const { data, error } = await supabase.from('settings').update({ value: items })
      .eq('key', 'homepage_menu').eq('value', JSON.stringify(current.value)).select('key').maybeSingle();
    if (error) {
      console.error('[homepage-menu] Could not save menu:', error);
      fail('/admin/homepage', 'Could not save the homepage menu.');
    }
    if (!data) fail('/admin/homepage', 'The menu changed elsewhere. Reload and try again.');
  } else {
    const { error } = await supabase.from('settings').insert({ key: 'homepage_menu', value: items });
    if (error) {
      console.error('[homepage-menu] Could not create menu:', error);
      fail('/admin/homepage', 'Could not save the homepage menu. Reload and try again.');
    }
  }
  revalidatePath('/', 'layout');
}

export async function saveHomepageItem(fd: FormData) {
  await requireAdmin('products');
  const id = str(fd, 'id');
  const back = id ? `/admin/homepage/${encodeURIComponent(id)}` : '/admin/homepage/new';
  let images: unknown;
  try {
    images = JSON.parse(str(fd, 'images'));
  } catch {
    fail(back, 'Choose at least one image.');
  }
  const parsedImages = homepageImagesSchema.safeParse(images);
  if (!parsedImages.success) fail(back, parsedImages.error.issues[0]?.message || 'Choose valid images.');
  const section = str(fd, 'section');
  let variants: unknown;
  try {
    variants = JSON.parse(str(fd, 'variants') || '[]');
  } catch {
    fail(back, 'Please check the colour variations.');
  }
  const parsed = menuItemSchema.safeParse({
    id: id || randomUUID(),
    section,
    kind: section === 'combos' && fd.get('contains_wine') === 'on' ? 'wines' : section,
    name: str(fd, 'name'),
    description: str(fd, 'description'),
    image: parsedImages.data[0],
    images: parsedImages.data,
    originalPrice: str(fd, 'originalPrice') === '' ? NaN : Number(str(fd, 'originalPrice')),
    offerPrice: str(fd, 'offerPrice') === '' ? NaN : Number(str(fd, 'offerPrice')),
    variants,
  });
  if (!parsed.success) fail(back, parsed.error.issues[0]?.message || 'Please check the form.');
  const item = parsed.data;
  await updateMenu((items) => {
    if (id && !items.some((entry) => entry.id === id)) fail('/admin/homepage', 'This item no longer exists.');
    return id ? items.map((entry) => entry.id === id ? item : entry) : [...items, item];
  });
  done('/admin/homepage', 'Homepage item saved.');
}

export async function deleteHomepageItem(fd: FormData) {
  await requireAdmin('products_delete');
  const id = str(fd, 'id');
  await updateMenu((items) => {
    if (!items.some((entry) => entry.id === id)) fail('/admin/homepage', 'This item no longer exists.');
    return items.filter((entry) => entry.id !== id);
  });
  done('/admin/homepage', 'Homepage item removed.');
}
