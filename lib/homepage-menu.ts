import { cache } from 'react';
import { z } from 'zod';
import { db } from '@/lib/supabase/admin';
import { DEFAULT_MENU } from '@/lib/menu';

const section = z.enum(['combos', 'cakes', 'candles', 'wines']);
const image = z.string().min(1).max(2048).refine((value) => {
  if (value.startsWith('/') && !value.startsWith('//') && !value.includes('\\')) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}, 'Choose a valid image.');

export const homepageImagesSchema = z.array(image).min(1, 'Choose at least one image.').max(5, 'Choose up to 5 images.');

const price = z.number().finite().min(0).max(10_000_000).multipleOf(0.01);
const variantSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,80}$/),
  colour: z.string().trim().min(1).max(60),
  swatch: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Choose a valid swatch colour.'),
  image: image.optional(),
  originalPrice: price,
  offerPrice: price,
}).refine((variant) => variant.offerPrice <= variant.originalPrice, 'Colour offer price cannot exceed its original price.');

export const menuItemSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,80}$/),
  section,
  kind: section,
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(3000),
  image,
  images: homepageImagesSchema.optional(),
  originalPrice: price,
  offerPrice: price,
  variants: z.array(variantSchema).max(30).optional(),
}).refine((item) => !item.images || item.images[0] === item.image, 'The first image must be the main image.')
  .refine((item) => item.offerPrice <= item.originalPrice, 'Offer price cannot exceed the original price.')
  .refine((item) => !item.variants?.length || item.section === 'candles', 'Colour variations are only available for candles.')
  .refine((item) => !item.variants || new Set(item.variants.map((variant) => variant.id)).size === item.variants.length, 'Colour variation IDs must be unique.')
  .refine((item) => !item.variants || new Set(item.variants.map((variant) => variant.colour.toLowerCase())).size === item.variants.length, 'Colour names must be unique.')
  .refine((item) => item.section === 'combos'
    ? item.kind === 'combos' || item.kind === 'wines'
    : item.kind === item.section, 'Invalid section or wine selection.');

const menuSchema = z.array(menuItemSchema).max(300).refine(
  (items) => new Set(items.map((item) => item.id)).size === items.length,
  'Menu item IDs must be unique.',
);

export async function readHomepageMenu() {
  const { data, error } = await db().from('settings').select('value').eq('key', 'homepage_menu').maybeSingle();
  if (error) throw new Error('Could not load the homepage menu.', { cause: error });
  if (!data) return { items: DEFAULT_MENU, stored: false, value: null };
  const parsed = menuSchema.safeParse(data.value);
  if (!parsed.success) throw new Error('The saved homepage menu is invalid.', { cause: parsed.error });
  return { items: parsed.data, stored: true, value: data.value };
}

export const getHomepageMenu = cache(async () => (await readHomepageMenu()).items);

export const getHomepageMenuForDisplay = cache(async () => {
  try {
    return await getHomepageMenu();
  } catch (error) {
    console.error('[homepage-menu] Could not load menu for display:', error);
    return null;
  }
});
