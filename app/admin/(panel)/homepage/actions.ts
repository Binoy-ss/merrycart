'use server';

import { randomUUID } from 'crypto';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth';
import { done, fail } from '@/lib/flash';
import { homepageImagesSchema, homepageSectionSchema, menuItemSchema, readHomepageMenu } from '@/lib/homepage-menu';
import { DEFAULT_SECTIONS, type HomepageSection, type MenuItem } from '@/lib/menu';
import { db } from '@/lib/supabase/admin';

const str = (fd: FormData, key: string) => String(fd.get(key) ?? '').trim();

async function updateMenu(change: (menu: { items: MenuItem[]; sections: HomepageSection[] }) => { items: MenuItem[]; sections: HomepageSection[] }) {
  let current;
  try {
    current = await readHomepageMenu();
  } catch (error) {
    console.error('[homepage-menu] Could not load menu:', error);
    fail('/admin/homepage', 'Could not load the homepage menu. Please try again.');
  }
  const { items, sections } = change(current);
  if (items.length > 300) fail('/admin/homepage', 'The homepage menu cannot exceed 300 items.');
  if (sections.length > 50) fail('/admin/homepage', 'The homepage cannot exceed 50 custom sections.');
  const value = sections.length ? { items, sections } : items;
  const supabase = db();
  if (current.stored) {
    const { data, error } = await supabase.from('settings').update({ value })
      .eq('key', 'homepage_menu').eq('value', JSON.stringify(current.value)).select('key').maybeSingle();
    if (error) {
      console.error('[homepage-menu] Could not save menu:', error);
      fail('/admin/homepage', 'Could not save the homepage menu.');
    }
    if (!data) fail('/admin/homepage', 'The menu changed elsewhere. Reload and try again.');
  } else {
    const { error } = await supabase.from('settings').insert({ key: 'homepage_menu', value });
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
  await updateMenu(({ items, sections }) => {
    if (id && !items.some((entry) => entry.id === id)) fail('/admin/homepage', 'This item no longer exists.');
    const selected = [...DEFAULT_SECTIONS, ...sections].find((entry) => entry.id === section);
    if (!selected) fail(back, 'This section no longer exists. Reload and try again.');
    const parsed = menuItemSchema.safeParse({
      id: id || randomUUID(),
      section,
      kind: selected.kind === 'combos' && fd.get('contains_wine') === 'on' ? 'wines' : selected.kind,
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
    return { items: id ? items.map((entry) => entry.id === id ? item : entry) : [...items, item], sections };
  });
  done('/admin/homepage', 'Homepage item saved.');
}

export async function deleteHomepageItem(fd: FormData) {
  await requireAdmin('products_delete');
  const id = str(fd, 'id');
  await updateMenu(({ items, sections }) => {
    if (!items.some((entry) => entry.id === id)) fail('/admin/homepage', 'This item no longer exists.');
    return { items: items.filter((entry) => entry.id !== id), sections };
  });
  done('/admin/homepage', 'Homepage item removed.');
}

export async function saveHomepageSection(fd: FormData) {
  await requireAdmin('products');
  const id = str(fd, 'id');
  await updateMenu(({ items, sections }) => {
    const existing = id ? sections.find((entry) => entry.id === id) : undefined;
    if (id && !existing) fail('/admin/homepage', 'This section no longer exists.');
    const parsed = homepageSectionSchema.safeParse({
      id: id || randomUUID(),
      label: str(fd, 'label'),
      kind: existing?.kind ?? str(fd, 'kind'),
    });
    if (!parsed.success) fail('/admin/homepage', parsed.error.issues[0]?.message || 'Please check the section.');
    const section = parsed.data;
    if ([...DEFAULT_SECTIONS, ...sections].some((entry) => entry.id !== id && entry.label.toLowerCase() === section.label.toLowerCase())) {
      fail('/admin/homepage', 'A section with that name already exists.');
    }
    return { items, sections: id ? sections.map((entry) => entry.id === id ? section : entry) : [...sections, section] };
  });
  done('/admin/homepage', 'Homepage section saved.');
}

export async function deleteHomepageSection(fd: FormData) {
  await requireAdmin('products_delete');
  const id = str(fd, 'id');
  await updateMenu(({ items, sections }) => {
    const section = sections.find((entry) => entry.id === id);
    if (!section) fail('/admin/homepage', 'This section no longer exists.');
    return {
      items: items.map((item) => item.section === id ? { ...item, section: section.kind } : item),
      sections: sections.filter((entry) => entry.id !== id),
    };
  });
  done('/admin/homepage', 'Section removed; its items were moved to the matching default section.');
}
