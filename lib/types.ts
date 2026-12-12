export type Variant = { id: string; product_id: string; label: string; price: number; sort_order: number };
export type ProductImage = { id: string; url: string; sort_order: number; is_main: boolean };
export type Category = {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
  is_active: boolean;
  age_restricted: boolean;
};
export type ProductStatus = 'active' | 'hidden' | 'out_of_stock';
export type Product = {
  id: string;
  slug: string;
  name: string;
  description: string;
  price: number;
  discount_price: number | null;
  stock: number;
  sku: string | null;
  tags: string[];
  status: ProductStatus;
  featured: boolean;
  created_at: string;
  category_id: string | null;
  category: Category | null;
  images: ProductImage[];
  variants: Variant[];
};

export type Settings = {
  shop_name: string;
  tagline: string;
  logo_url: string;
  whatsapp_number: string;
  phone: string;
  address: string;
  working_hours: string;
  map_embed_url: string;
  banners: string[];
  hero_title: string;
  hero_subtitle: string;
  offer_title: string;
  offer_text: string;
  wine_enabled: boolean;
  age_gate_enabled: boolean;
  low_stock_threshold: number;
};

export type AppUser = {
  id: string;
  phone: string;
  name: string | null;
  address: string | null;
  role: string;
  created_at: string;
};
