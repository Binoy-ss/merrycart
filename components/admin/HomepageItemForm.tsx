'use client';

import Link from 'next/link';
import { useState } from 'react';
import ImageManager from '@/components/admin/ImageManager';
import type { MenuItem } from '@/lib/menu';

export default function HomepageItemForm({ item, action }: { item: MenuItem | null | undefined; action: (fd: FormData) => Promise<void> }) {
  const [uploading, setUploading] = useState(false);
  return (
    <form action={action} className="space-y-6" onSubmit={(event) => { if (uploading) event.preventDefault(); }}>
      {item && <input type="hidden" name="id" value={item.id} />}
      <div className="card grid gap-4 p-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="name" className="label">Name</label>
          <input id="name" name="name" className="input" required maxLength={120} defaultValue={item?.name} />
        </div>
        <div>
          <label htmlFor="section" className="label">Homepage section</label>
          <select id="section" name="section" className="input" defaultValue={item?.section ?? 'combos'}>
            <option value="combos">Combo offers</option><option value="cakes">Cakes</option><option value="candles">Candles</option><option value="wines">Wines</option>
          </select>
        </div>
        <label className="flex items-end gap-2 pb-2 text-sm font-medium">
          <input type="checkbox" name="contains_wine" className="h-4 w-4 accent-wine-700" defaultChecked={item?.section === 'combos' && item.kind === 'wines'} />
          Combo contains wine
        </label>
        <div className="sm:col-span-2">
          <label htmlFor="description" className="label">Description</label>
          <textarea id="description" name="description" rows={4} maxLength={3000} className="input" defaultValue={item?.description} />
        </div>
        <div>
          <label htmlFor="originalPrice" className="label">Original price ₹</label>
          <input id="originalPrice" name="originalPrice" type="number" step="0.01" min="0" max="10000000" required className="input" defaultValue={item?.originalPrice} />
        </div>
        <div>
          <label htmlFor="offerPrice" className="label">Offer price ₹</label>
          <input id="offerPrice" name="offerPrice" type="number" step="0.01" min="0" max="10000000" required className="input" defaultValue={item?.offerPrice} />
        </div>
      </div>
      <div className="card p-5">
        <ImageManager name="images" initial={item ? item.images ?? [item.image] : []} max={5} label="Homepage images (1–5)" onBusyChange={setUploading} />
      </div>
      <div className="flex gap-3">
        <button disabled={uploading} className="btn btn-primary">{uploading ? 'Uploading image…' : 'Save item'}</button>
        <Link href="/admin/homepage" className="btn btn-outline">Cancel</Link>
      </div>
    </form>
  );
}
