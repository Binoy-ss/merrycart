import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { db } from '@/lib/supabase/admin';
import ProductForm from '@/components/admin/ProductForm';
import Flash from '@/components/admin/Flash';
import { deleteProduct, saveProduct } from '../actions';

export const dynamic = 'force-dynamic';

export default async function EditProduct({ params, searchParams }: { params: { id: string }; searchParams: { error?: string; saved?: string } }) {
  const admin = await requireAdmin('products');
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) notFound();
  const supabase = db();
  const [{ data: p }, { data: cats }] = await Promise.all([
    supabase.from('products').select('*, images:product_images(*), variants:product_variants(*)').eq('id', params.id).maybeSingle(),
    supabase.from('categories').select('id, name').order('sort_order'),
  ]);
  if (!p) notFound();

  const images = [...(p.images ?? [])].sort((a: any, b: any) => a.sort_order - b.sort_order).map((i: any) => i.url);
  const variants = [...(p.variants ?? [])].sort((a: any, b: any) => a.sort_order - b.sort_order).map((v: any) => ({ label: v.label, price: Number(v.price) }));

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link href="/admin/products" className="text-sm text-wine-700 hover:underline">← All products</Link>
        <h1 className="mt-1 text-3xl">Edit product</h1>
      </div>
      <Flash sp={searchParams} />
      <ProductForm
        action={saveProduct}
        categories={cats ?? []}
        product={{
          id: p.id, name: p.name, category_id: p.category_id, description: p.description,
          price: Number(p.price), discount_price: p.discount_price != null ? Number(p.discount_price) : null,
          stock: p.stock, sku: p.sku, tags: p.tags ?? [], status: p.status, featured: p.featured, variants, images,
        }}
      />
      {can(admin.role, 'products_delete') && (
        <form action={deleteProduct} className="card border border-red-200 p-5">
          <input type="hidden" name="id" value={p.id} />
          <p className="font-serif text-lg text-red-700">Delete product</p>
          <p className="mt-1 text-sm text-stone-600">This removes the product from the website for good. Past orders keep their details. To just take it off the website for a while, set Visibility to Hidden instead.</p>
          <button className="btn btn-danger btn-sm mt-3">Delete this product</button>
        </form>
      )}
    </div>
  );
}
