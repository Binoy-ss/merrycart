import { slugify } from '@/lib/utils';

export type MenuKind = 'combos' | 'cakes' | 'candles' | 'wines';
export type HomepageSection = { id: string; label: string; kind: MenuKind };
export const DEFAULT_SECTIONS: HomepageSection[] = [
  { id: 'combos', label: 'Combo offers', kind: 'combos' },
  { id: 'cakes', label: 'Cakes', kind: 'cakes' },
  { id: 'candles', label: 'Candles', kind: 'candles' },
  { id: 'wines', label: 'Wines', kind: 'wines' },
];
export type CandleVariant = {
  id: string;
  colour: string;
  swatch: string;
  image?: string;
  originalPrice: number;
  offerPrice: number;
};
export type MenuItem = {
  id: string;
  section: string;
  kind: MenuKind;
  name: string;
  description: string;
  image: string;
  images?: string[];
  originalPrice: number;
  offerPrice: number;
  variants?: CandleVariant[];
};

export function menuSelection(item: MenuItem, variantId?: string) {
  if (item.variants?.length) return item.variants.find((variant) => variant.id === variantId);
  return variantId ? undefined : item;
}

const CAKE_IMG = '/Assets/Cakes/cake1.jpg';
const candleImg = (n: number) => `/Assets/Candels/WhatsApp Image 2026-12-12 at 8.28.20 AM${['', ' (1)', ' (2)'][n]}.jpeg`;

const item = (kind: MenuKind, name: string, description: string, image: string, originalPrice: number, offerPrice: number, section: MenuKind = kind): MenuItem =>
  ({ id: slugify(name), section, kind, name, description, image, originalPrice, offerPrice });

export const COMBOS = [
  item('combos', 'Cake & Candle Celebration', 'A celebration cake with a scented candle', CAKE_IMG, 1499, 1199),
  item('combos', 'Festive Glow Combo', 'Three holiday candles with a festive gift bag', candleImg(2), 1299, 999),
  item('wines', 'Wine & Celebration Box', 'A wine selection paired with a candle and gift', '/Assets/poster.png', 2499, 1999, 'combos'),
];

export const CAKES = [
  'Chocolate Truffle Cake', 'Black Forest Cake', 'Red Velvet Cake', 'Butterscotch Cake',
  'Vanilla Cream Cake', 'Pineapple Cake', 'Strawberry Cake', 'Fruit Cake',
  'Blueberry Cake', 'Caramel Cake', 'KitKat Cake', 'Premium Designer Cake',
].map((name, i) => item('cakes', name, 'Fresh celebration cake from our collection. Choose this cake for birthdays, weddings and festive occasions.', CAKE_IMG, 899 + (i % 4) * 200, 699 + (i % 4) * 200));

export const CANDLES = ['Rose Candle', 'Bear Candle', 'Green Holiday Candle', 'Vanilla Candle', 'Lavender Candle', 'Festive Candle']
  .map((name, i) => item('candles', name, 'A handpicked scented candle, prepared for celebrations, gifting and festive home décor.', candleImg(i === 2 ? 2 : i % 2), 399 + (i % 3) * 100, 299 + (i % 3) * 100));

export const WINES = [
  ['Red Wine', 1899, 1499],
  ['White Wine', 1699, 1399],
  ['Sparkling Wine', 2199, 1799],
].map(([name, orig, offer], i) => item('wines', name as string, 'A selected wine in available sizes, suitable for celebrations and special dinners.', candleImg(i), orig as number, offer as number));

export const DEFAULT_MENU = [...COMBOS, ...CAKES, ...CANDLES, ...WINES];
