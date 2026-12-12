'use client';

import { useState } from 'react';
import ImageManager from '@/components/admin/ImageManager';

type Cat = { id: string; name: string };
type Variant = { label: string; price: string };
type Props = {
  action: (formData: FormData) => void | Promise<void>;
  categories: Cat[];
  product?: {
    id: string;
    name: string;
    category_id: string | null;
    description: string;
    price: number;
    discount_price: number | null;
    stock: number;
    sku: string | null;
    tags: string[];
    status: string;
    featured: boolean;
    variants: { label: string; price: number }[];
    images: string[];
  };
};

export default function ProductForm({ action, categories, product }: Props) {
  const [variants, setVariants] = useState<Variant[]>(
    product?.variants.map((v) => ({ label: v.label, price: String(v.price) })) ?? [],
  );

  return (
    <form action={action} className="space-y-6">
      {product && <input type="hidden" name="id" value={product.id} />}
      <input type="hidden" name="variants" value={JSON.stringify(variants.filter((v) => v.label.trim() && v.price !== ''))} />

      <div className="card grid gap-4 p-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="name" className="label">Product name</label>
          <input id="name" name="name" required maxLength={120} className="input" defaultValue={product?.name} />
        </div>
        <div>
          <label htmlFor="category_id" className="label">Category</label>
          <select id="category_id" name="category_id" required className="input" defaultValue={product?.category_id ?? ''}>
            <option value="" disabled>Select…</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="sku" className="label">SKU</label>
          <input id="sku" name="sku" maxLength={40} className="input" defaultValue={product?.sku ?? ''} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="description" className="label">Description</label>
          <textarea id="description" name="description" rows={5} maxLength={3000} className="input" defaultValue={product?.description} />
        </div>
      </div>

      <div className="card grid gap-4 p-5 sm:grid-cols-4">
        <div>
          <label htmlFor="price" className="label">Price ₹</label>
          <input id="price" name="price" type="number" step="0.01" min="0" required className="input" defaultValue={product?.price} />
        </div>
        <div>
          <label htmlFor="discount_price" className="label">Discount price ₹</label>
          <input id="discount_price" name="discount_price" type="number" step="0.01" min="0" className="input" defaultValue={product?.discount_price ?? ''} />
        </div>
        <div>
          <label htmlFor="stock" className="label">Stock qty</label>
          <input id="stock" name="stock" type="number" min="0" step="1" required className="input" defaultValue={product?.stock ?? 10} />
        </div>
        <div>
          <label htmlFor="status" className="label">Visibility</label>
          <select id="status" name="status" className="input" defaultValue={product?.status ?? 'active'}>
            <option value="active">Active</option>
            <option value="hidden">Hidden</option>
            <option value="out_of_stock">Out of stock</option>
          </select>
        </div>
        <div className="sm:col-span-3">
          <label htmlFor="tags" className="label">Tags (comma separated)</label>
          <input id="tags" name="tags" className="input" placeholder="Eggless, Vegan, Gift, 750ml" defaultValue={product?.tags.join(', ')} />
        </div>
        <label className="flex items-end gap-2 pb-2 text-sm font-medium">
          <input type="checkbox" name="featured" className="h-4 w-4 accent-wine-700" defaultChecked={product?.featured} /> Featured on home page
        </label>
      </div>

      <div className="card p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-serif text-lg text-wine-900">Variants</p>
            <p className="text-xs text-stone-500">Weight / size / scent / volume. Each option has its own price. Leave empty for a single-price product.</p>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setVariants((v) => [...v, { label: '', price: '' }])}>+ Add variant</button>
        </div>
        {variants.length > 0 && (
          <ul className="mt-4 space-y-2">
            {variants.map((v, i) => (
              <li key={i} className="grid grid-cols-[1fr_8rem_auto] gap-2">
                <input aria-label="Variant label" className="input" placeholder="e.g. 1 kg" value={v.label} maxLength={40}
                  onChange={(e) => setVariants((arr) => arr.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                <input aria-label="Variant price" className="input" type="number" min="0" step="0.01" placeholder="₹ price" value={v.price}
                  onChange={(e) => setVariants((arr) => arr.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))} />
                <button type="button" aria-label="Remove variant" className="btn btn-danger btn-sm" onClick={() => setVariants((arr) => arr.filter((_, j) => j !== i))}>✕</button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card p-5">
        <ImageManager name="images" initial={product?.images ?? []} max={8} label="Photos" />
      </div>

      <div className="flex gap-3">
        <button className="btn btn-primary">{product ? 'Save changes' : 'Create product'}</button>
        <a href="/admin/products" className="btn btn-outline">Cancel</a>
      </div>
    </form>
  );
}
