'use client';

import Link from 'next/link';
import { useState } from 'react';
import ImageManager from '@/components/admin/ImageManager';
import type { HomepageSection, MenuItem } from '@/lib/menu';

export default function HomepageItemForm({ item, sections, action }: { item: MenuItem | null | undefined; sections: HomepageSection[]; action: (fd: FormData) => Promise<void> }) {
  const [uploading, setUploading] = useState(false);
  const [section, setSection] = useState(item?.section ?? 'combos');
  const sectionKind = sections.find((entry) => entry.id === section)?.kind;
  const [variants, setVariants] = useState(() => (item?.variants ?? []).map((variant) => ({
    ...variant, image: variant.image ?? '', originalPrice: String(variant.originalPrice), offerPrice: String(variant.offerPrice),
  })));
  const updateVariant = (index: number, patch: Partial<(typeof variants)[number]>) =>
    setVariants((current) => current.map((variant, i) => i === index ? { ...variant, ...patch } : variant));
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
          <select id="section" name="section" className="input" value={section} onChange={(event) => setSection(event.target.value)}>
            {sections.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
          </select>
        </div>
        {sectionKind === 'combos' && <label className="flex items-end gap-2 pb-2 text-sm font-medium">
          <input type="checkbox" name="contains_wine" className="h-4 w-4 accent-wine-700" defaultChecked={item?.kind === 'wines' && sections.find((entry) => entry.id === item.section)?.kind === 'combos'} />
          Combo contains wine
        </label>}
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
      <input type="hidden" name="variants" value={JSON.stringify(variants.map((variant) => ({
        ...variant, image: variant.image.trim() || undefined,
        originalPrice: variant.originalPrice === '' ? null : Number(variant.originalPrice),
        offerPrice: variant.offerPrice === '' ? null : Number(variant.offerPrice),
      })))} />
      {sectionKind === 'candles' && (
        <div className="card space-y-4 p-5">
          <div>
            <h2 className="text-lg font-bold">Candle colours</h2>
            <p className="mt-1 text-sm text-stone-600">Add each available colour and its prices. Leave the image URL blank to use the main image. Existing cart selections use the colour ID, so edit a colour rather than removing and recreating it.</p>
          </div>
          {variants.map((variant, index) => (
            <fieldset key={variant.id} className="grid gap-3 rounded-lg border border-stone-200 p-4 sm:grid-cols-2">
              <legend className="px-1 text-sm font-bold">Colour {index + 1}</legend>
              <label className="text-sm font-medium">Colour name
                <input className="input mt-1" required maxLength={60} value={variant.colour} onChange={(event) => updateVariant(index, { colour: event.target.value })} />
              </label>
              <label className="text-sm font-medium">Swatch
                <input type="color" className="input mt-1 h-11" value={variant.swatch} onChange={(event) => updateVariant(index, { swatch: event.target.value })} />
              </label>
              <label className="text-sm font-medium">Original price ₹
                <input type="number" className="input mt-1" required min="0" max="10000000" step="0.01" value={variant.originalPrice} onChange={(event) => updateVariant(index, { originalPrice: event.target.value })} />
              </label>
              <label className="text-sm font-medium">Offer price ₹
                <input type="number" className="input mt-1" required min="0" max="10000000" step="0.01" value={variant.offerPrice} onChange={(event) => updateVariant(index, { offerPrice: event.target.value })} />
              </label>
              <label className="text-sm font-medium sm:col-span-2">Colour image URL or site path (optional)
                <input className="input mt-1" maxLength={2048} value={variant.image} onChange={(event) => updateVariant(index, { image: event.target.value })} placeholder="/Assets/... or https://..." />
              </label>
              <button type="button" className="w-fit text-sm font-bold text-red-700" onClick={() => setVariants((current) => current.filter((_, i) => i !== index))}>Remove colour</button>
            </fieldset>
          ))}
          <button type="button" className="btn btn-outline btn-sm" disabled={variants.length >= 30} onClick={() => setVariants((current) => [...current, {
            id: crypto.randomUUID(), colour: '', swatch: '#ffffff', image: '', originalPrice: '', offerPrice: '',
          }])}>Add colour</button>
        </div>
      )}
      {sectionKind !== 'candles' && variants.length > 0 && <p role="alert" className="text-sm text-red-700">Remove candle colours before changing the section.</p>}
      <div className="flex gap-3">
        <button disabled={uploading} className="btn btn-primary">{uploading ? 'Uploading image…' : 'Save item'}</button>
        <Link href="/admin/homepage" className="btn btn-outline">Cancel</Link>
      </div>
    </form>
  );
}
