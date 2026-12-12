'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type V = { id: string; label: string; price: number };
type Props = {
  productId: string;
  slug: string;
  basePrice: number;
  variants: V[];
  stock: number;
  soldOut: boolean;
  loggedIn: boolean;
  defaultAddress: string;
};

const inr = (n: number) => '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });

export default function BuyPanel({ productId, slug, basePrice, variants, stock, soldOut, loggedIn, defaultAddress }: Props) {
  const router = useRouter();
  const [variantId, setVariantId] = useState(variants[0]?.id ?? '');
  const [qty, setQty] = useState(1);
  const [date, setDate] = useState('');
  const [address, setAddress] = useState(defaultAddress);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const unit = variants.length ? variants.find((v) => v.id === variantId)?.price ?? basePrice : basePrice;
  const maxQty = Math.max(1, Math.min(stock, 20));
  const today = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);

  async function buyNow() {
    setError('');
    if (!loggedIn) {
      router.push(`/login?next=${encodeURIComponent('/product/' + slug)}`);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ productId, variantId: variantId || null, qty, deliveryDate: date, address, notes }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        router.push(`/login?next=${encodeURIComponent('/product/' + slug)}`);
        return;
      }
      if (res.status === 403 && data.code === 'AGE_REQUIRED') {
        router.refresh();
        return;
      }
      if (!res.ok) throw new Error(data.error || 'Could not place your order.');
      window.location.href = data.whatsappUrl; // opens WhatsApp with the prefilled message
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {variants.length > 0 && (
        <fieldset>
          <legend className="label">Choose option</legend>
          <div className="flex flex-wrap gap-2">
            {variants.map((v) => (
              <label key={v.id} className={`cursor-pointer rounded-full border px-4 py-2 text-sm transition ${variantId === v.id ? 'border-wine-700 bg-wine-700 text-white' : 'border-stone-300 bg-white hover:border-wine-400'}`}>
                <input type="radio" name="variant" className="sr-only" checked={variantId === v.id} onChange={() => setVariantId(v.id)} />
                {v.label} · {inr(v.price)}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="flex items-end gap-6">
        <div>
          <label className="label" htmlFor="qty">Quantity</label>
          <div className="flex items-center rounded-full border border-stone-300 bg-white">
            <button type="button" aria-label="Decrease quantity" className="h-10 w-10 text-lg" onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
            <input id="qty" className="w-10 bg-transparent text-center text-sm font-semibold" readOnly value={qty} aria-live="polite" />
            <button type="button" aria-label="Increase quantity" className="h-10 w-10 text-lg" onClick={() => setQty((q) => Math.min(maxQty, q + 1))}>+</button>
          </div>
        </div>
        <div className="pb-1">
          <p className="label !mb-0">Total</p>
          <p className="font-serif text-2xl font-semibold text-wine-800">{inr(unit * qty)}</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="date">Delivery date (optional)</label>
          <input id="date" type="date" min={today} className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="addr">Delivery address (optional)</label>
          <textarea id="addr" rows={2} maxLength={500} className="input" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House / street / landmark / pincode" />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="notes">Message on cake / notes (optional)</label>
          <input id="notes" maxLength={200} className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </div>

      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <button onClick={buyNow} disabled={busy || soldOut} className="btn btn-primary w-full !py-3.5 text-base">
        {soldOut ? 'Out of stock' : busy ? 'Opening WhatsApp…' : loggedIn ? 'Buy Now on WhatsApp' : 'Login to Buy Now'}
      </button>
      <p className="text-center text-xs text-stone-500">
        We save your order and open a WhatsApp chat with the shop to confirm delivery and payment.
      </p>
    </div>
  );
}
