'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { buildUpiPaymentUrl } from '@/lib/upi';
import { normalizePhone } from '@/lib/utils';
import TermsDialog from '@/components/TermsDialog';
import OrderConfirmation, { type PlacedOrder } from '@/components/OrderConfirmation';

type V = { id: string; label: string; price: number };
type Props = {
  productId: string;
  basePrice: number;
  variants: V[];
  stock: number;
  soldOut: boolean;
};

const inr = (n: number) => '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });

export default function BuyPanel({ productId, basePrice, variants, stock, soldOut }: Props) {
  const router = useRouter();
  const [variantId, setVariantId] = useState(variants[0]?.id ?? '');
  const [qty, setQty] = useState(1);
  const [date, setDate] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showTerms, setShowTerms] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<PlacedOrder | null>(null);

  const unit = variants.length ? variants.find((v) => v.id === variantId)?.price ?? basePrice : basePrice;
  const maxQty = Math.max(1, Math.min(stock, 20));
  const today = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);

  function buyNow() {
    setError('');
    if (!name.trim() || !phone.trim()) {
      setError('Enter your name and mobile number.');
      return;
    }
    if (!normalizePhone(phone)) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    setShowTerms(true);
  }

  async function placeOrder() {
    setShowTerms(false);
    setBusy(true);
    const whatsappTab = window.open('', '_blank');
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ productId, variantId: variantId || null, qty, name, phone, deliveryDate: date, address, notes }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 403 && data.code === 'AGE_REQUIRED') {
        whatsappTab?.close();
        setBusy(false);
        router.refresh();
        return;
      }
      if (!res.ok) throw new Error(data.error || 'Could not place your order.');
      const order: PlacedOrder = {
        orderNo: data.orderNo,
        total: data.total,
        whatsappUrl: data.whatsappUrl,
        paymentUrl: buildUpiPaymentUrl({ amount: data.total, orderNo: data.orderNo }),
      };
      setPlacedOrder(order);
      try {
        if (whatsappTab) whatsappTab.location.href = order.whatsappUrl;
        window.location.href = order.paymentUrl;
      } catch (error) {
        console.error('Could not open payment or WhatsApp:', error);
      }
    } catch (e) {
      whatsappTab?.close();
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
      setBusy(false);
    }
  }

  if (placedOrder) return <OrderConfirmation order={placedOrder} />;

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
          <label className="label" htmlFor="buyer-name">Name *</label>
          <input id="buyer-name" autoComplete="name" maxLength={80} className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="buyer-phone">Mobile number *</label>
          <input id="buyer-phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} className="input" placeholder="+91 98765 43210" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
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
        {soldOut ? 'Out of stock' : busy ? 'Opening UPI…' : 'Buy Now & Pay by UPI'}
      </button>
      <p className="text-center text-xs text-stone-500">
        We save your order, open your UPI app with the amount filled in, and prepare a WhatsApp confirmation.
      </p>
      {showTerms && <TermsDialog onCancel={() => setShowTerms(false)} onAgree={placeOrder} />}
    </div>
  );
}
