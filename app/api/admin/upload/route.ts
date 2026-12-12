import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { getAdmin } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { db } from '@/lib/supabase/admin';
import { sameOrigin } from '@/lib/request';

export const dynamic = 'force-dynamic';

const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const MAX_BYTES = 6 * 1024 * 1024;

/** Image upload for products, logo and banners. Admin only (owner). */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const admin = await getAdmin();
  if (!admin || !(can(admin.role, 'products') || can(admin.role, 'settings'))) {
    return NextResponse.json({ error: 'Not allowed' }, { status: 403 });
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) return NextResponse.json({ error: 'No file uploaded.' }, { status: 400 });
  const ext = TYPES[file.type];
  if (!ext) return NextResponse.json({ error: 'Only JPG, PNG or WebP images are allowed.' }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: 'Image is too large (max 6 MB).' }, { status: 400 });

  const folderRaw = String(form?.get('folder') || 'products');
  const folder = ['products', 'branding'].includes(folderRaw) ? folderRaw : 'products';
  const path = `${folder}/${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${ext}`;

  const supabase = db();
  const { error } = await supabase.storage
    .from('product-images')
    .upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, cacheControl: '31536000', upsert: false });
  if (error) {
    console.error('[upload]', error);
    return NextResponse.json({ error: 'Upload failed. Please try again.' }, { status: 500 });
  }
  const { data } = supabase.storage.from('product-images').getPublicUrl(path);
  return NextResponse.json({ ok: true, url: data.publicUrl });
}
