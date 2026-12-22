import { cache } from 'react';
import { z } from 'zod';
import { db } from '@/lib/supabase/admin';
import { DEFAULT_MENU, DEFAULT_SECTIONS } from '@/lib/menu';

const kind = z.enum(['combos', 'cakes', 'candles', 'wines']);
const sectionId = z.string().regex(/^[a-z0-9-]{1,80}$/);
export const homepageSectionSchema = z.object({
  id: sectionId,
  label: z.string().trim().min(1, 'Enter a section name.').max(80),
  kind,
});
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
  section: sectionId,
  kind,
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(3000),
  image,
  images: homepageImagesSchema.optional(),
  originalPrice: price,
  offerPrice: price,
  variants: z.array(variantSchema).max(30).optional(),
}).refine((item) => !item.images || item.images[0] === item.image, 'The first image must be the main image.')
  .refine((item) => item.offerPrice <= item.originalPrice, 'Offer price cannot exceed the original price.')
  .refine((item) => !item.variants?.length || item.kind === 'candles', 'Colour variations are only available for candles.')
  .refine((item) => !item.variants || new Set(item.variants.map((variant) => variant.id)).size === item.variants.length, 'Colour variation IDs must be unique.')
  .refine((item) => !item.variants || new Set(item.variants.map((variant) => variant.colour.toLowerCase())).size === item.variants.length, 'Colour names must be unique.');

const menuSchema = z.array(menuItemSchema).max(300).refine(
  (items) => new Set(items.map((item) => item.id)).size === items.length,
  'Menu item IDs must be unique.',
);
const customSectionsSchema = z.array(homepageSectionSchema).max(50);
const storedMenuSchema = z.union([
  menuSchema.transform((items) => ({ items, sections: [] })),
  z.object({ items: menuSchema, sections: customSectionsSchema }),
]).superRefine(({ items, sections }, ctx) => {
  const allSections = [...DEFAULT_SECTIONS, ...sections];
  if (new Set(allSections.map((entry) => entry.id)).size !== allSections.length) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Section IDs must be unique.' });
  }
  for (const item of items) {
    const section = allSections.find((entry) => entry.id === item.section);
    if (!section || (item.kind !== section.kind && !(section.kind === 'combos' && item.kind === 'wines'))) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid section or wine selection.' });
    }
  }
});

export async function readHomepageMenu() {
  const { data, error } = await db().from('settings').select('value').eq('key', 'homepage_menu').maybeSingle();
  if (error) throw new Error('Could not load the homepage menu.', { cause: error });
  if (!data) return { items: DEFAULT_MENU, sections: [], stored: false, value: null };
  const parsed = storedMenuSchema.safeParse(data.value);
  if (!parsed.success) throw new Error('The saved homepage menu is invalid.', { cause: parsed.error });
  return { ...parsed.data, stored: true, value: data.value };
}

export const getHomepageData = cache(async () => readHomepageMenu());
export const getHomepageMenu = cache(async () => (await getHomepageData()).items);

export const getHomepageDataForDisplay = cache(async () => {
  try {
    return await getHomepageData();
  } catch (error) {
    console.error('[homepage-menu] Could not load menu for display:', error);
    return null;
  }
});

export const getHomepageMenuForDisplay = cache(async () => {
  return (await getHomepageDataForDisplay())?.items ?? null;
});
