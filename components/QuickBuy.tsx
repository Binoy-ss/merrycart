'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

const SHOP_PHONE = '919746042397';

export type QuickBuyItem = {
  name: string;
  description?: string;
  image: string;
  originalPrice: number;
  offerPrice: number;
};

const inr = (value: number) => `₹${value.toLocaleString('en-IN')}`;

export default function QuickBuy({ item, compact = false }: { item: QuickBuyItem; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [date, setDate] = useState('');
  const [notes, setNotes] = useState('');
  const [locationUrl, setLocationUrl] = useState('');
  const [locationStatus, setLocationStatus] = useState('');

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [open]);

  function shareLocation() {
    setLocationStatus('Getting your location…');
    if (!navigator.geolocation) {
      setLocationStatus('Location sharing is not supported by this browser.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;
        setLocationUrl(`https://www.google.com/maps?q=${latitude},${longitude}`);
        setLocationStatus('Delivery location added.');
      },
      (error) => {
        const message = error.code === error.PERMISSION_DENIED
          ? 'Location permission was denied. Enter the address manually or allow location access.'
          : 'Could not get your location. Please enter the address manually.';
        setLocationStatus(message);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 300000 },
    );
  }

  function confirmOrder() {
    if (!name.trim() || !phone.trim() || !address.trim()) {
      window.alert('Please enter your name, phone number and delivery address.');
      return;
    }

    const origin = window.location.origin;
    const imageUrl = new URL(item.image, origin).toString();
    const lines = [
      'Hi, I would like to confirm this order:',
      `Item: ${item.name}`,
      item.description ? `Details: ${item.description}` : '',
      `Quantity: ${quantity}`,
      `Original price: ${inr(item.originalPrice)}`,
      `Offer price: ${inr(item.offerPrice)}`,
      `Total: ${inr(item.offerPrice * quantity)}`,
      `Image: ${imageUrl}`,
      `Name: ${name.trim()}`,
      `Phone: ${phone.trim()}`,
      `Delivery address: ${address.trim()}`,
      locationUrl ? `Google location: ${locationUrl}` : 'Google location: Not shared',
      date ? `Delivery date: ${date}` : '',
      notes.trim() ? `Notes: ${notes.trim()}` : '',
    ].filter(Boolean);

    window.open(`https://wa.me/${SHOP_PHONE}?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener,noreferrer');
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={compact ? 'btn btn-primary btn-sm mt-3 w-full' : 'btn btn-primary mt-4 w-full'}>
        Buy Now
      </button>

      {open && mounted && createPortal(
        <div className="fixed inset-0 z-[9999] flex h-dvh items-end justify-center bg-wine-950/60 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="quick-buy-title">
          <button type="button" aria-label="Close checkout" className="absolute inset-0 cursor-default" onClick={() => setOpen(false)} />
          <div className="relative max-h-[92vh] w-full overflow-y-auto rounded-t-lg bg-white sm:max-w-lg sm:rounded-lg">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-200 bg-white px-5 py-4">
              <h2 id="quick-buy-title" className="text-lg font-extrabold text-wine-900">Add to cart</h2>
              <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="flex h-9 w-9 items-center justify-center rounded-full text-xl text-stone-500 hover:bg-stone-100">×</button>
            </div>

            <div className="grid grid-cols-[88px_1fr] gap-4 border-b border-stone-100 p-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.image} alt={item.name} className="h-24 w-[88px] rounded-md object-cover" />
              <div>
                <p className="font-bold text-wine-900">{item.name}</p>
                {item.description && <p className="mt-1 text-sm text-stone-500">{item.description}</p>}
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-sm text-stone-400 line-through">{inr(item.originalPrice)}</span>
                  <span className="font-extrabold text-wine-700">{inr(item.offerPrice)}</span>
                </div>
                <div className="mt-3 flex items-center rounded-full border border-stone-300 w-fit">
                  <button type="button" aria-label="Decrease quantity" onClick={() => setQuantity((value) => Math.max(1, value - 1))} className="h-9 w-9">−</button>
                  <span className="w-8 text-center text-sm font-bold" aria-live="polite">{quantity}</span>
                  <button type="button" aria-label="Increase quantity" onClick={() => setQuantity((value) => Math.min(20, value + 1))} className="h-9 w-9">+</button>
                </div>
              </div>
            </div>

            <div className="space-y-4 p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="quick-name">Full name *</label>
                  <input id="quick-name" className="input" value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" />
                </div>
                <div>
                  <label className="label" htmlFor="quick-phone">Phone number *</label>
                  <input id="quick-phone" className="input" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+91 98765 43210" />
                </div>
              </div>
              <div>
                <label className="label" htmlFor="quick-address">Delivery address *</label>
                <textarea id="quick-address" rows={3} className="input" value={address} onChange={(event) => setAddress(event.target.value)} placeholder="House, street, landmark, pincode" />
              </div>
              <div>
                <label className="label">Google delivery location</label>
                <button type="button" onClick={shareLocation} className="btn btn-outline w-full">
                  {locationUrl ? 'Update current location' : 'Share my location'}
                </button>
                {locationStatus && (
                  <p className={`mt-2 text-xs ${locationUrl ? 'text-emerald-700' : 'text-stone-600'}`} role="status">
                    {locationStatus}
                  </p>
                )}
              </div>
              <div>
                <label className="label" htmlFor="quick-date">Delivery date</label>
                <input id="quick-date" type="date" className="input" value={date} onChange={(event) => setDate(event.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="quick-notes">Cake message or notes</label>
                <input id="quick-notes" className="input" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Optional" />
              </div>
              <div className="flex items-center justify-between border-t border-stone-200 pt-4">
                <span className="text-sm font-semibold text-stone-600">Order total</span>
                <span className="text-xl font-extrabold text-wine-800">{inr(item.offerPrice * quantity)}</span>
              </div>
              <button type="button" onClick={confirmOrder} className="btn btn-primary w-full !py-3.5">Confirm & send on WhatsApp</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
