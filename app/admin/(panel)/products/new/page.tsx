import { requireAdmin } from '@/lib/auth';
import { db } from '@/lib/supabase/admin';
import ProductForm from '@/components/admin/ProductForm';
import Flash from '@/components/admin/Flash';
import { saveProduct } from '../actions';

export const dynamic = 'force-dynamic';

export default async function NewProduct({ searchParams }: { searchParams: { error?: string } }) {
  await requireAdmin('products');
  const { data: cats } = await db().from('categories').select('id, name').order('sort_order');
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-3xl">Add product</h1>
      <Flash sp={searchParams} />
      <ProductForm action={saveProduct} categories={cats ?? []} />
    </div>
  );
}
