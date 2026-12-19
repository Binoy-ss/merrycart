'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { menuSelection, type MenuItem } from '@/lib/menu';
import { buildUpiPaymentUrl, MERCART_UPI_ID } from '@/lib/upi';
import { istToday, normalizePhone } from '@/lib/utils';
import TermsDialog from '@/components/TermsDialog';
import OrderConfirmation, { type PlacedOrder } from '@/components/OrderConfirmation';

type Line = { id: string; qty: number; variantId?: string; colour?: string; unitPrice?: number };
const CART_KEY = 'merry-cart';
const CART_EVENT = 'merry-cart-update';
const inr = (v: number) => `₹${v.toLocaleString('en-IN')}`;
const selectionFor = (line: Line, menu: Map<string, MenuItem>) => {
  const item = menu.get(line.id);
  return item ? menuSelection(item, line.variantId) : undefined;
};
const totalOf = (lines: Line[], menu: Map<string, MenuItem>) => lines.reduce((s, l) => s + (l.unitPrice ?? selectionFor(l, menu)?.offerPrice ?? 0) * l.qty, 0);

function readCart(): Line[] {
  try {
    const raw = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
    return Array.isArray(raw) ? raw.filter((l) => typeof l?.id === 'string' && Number.isInteger(l.qty) && l.qty > 0 && l.qty <= 20 && (l.variantId === undefined || typeof l.variantId === 'string') && (l.colour === undefined || typeof l.colour === 'string') && (l.unitPrice === undefined || (typeof l.unitPrice === 'number' && Number.isFinite(l.unitPrice) && l.unitPrice >= 0))) : [];
  } catch {
    return [];
  }
}

function writeCart(lines: Line[]) {
  localStorage.setItem(CART_KEY, JSON.stringify(lines));
  window.dispatchEvent(new Event(CART_EVENT));
}

function Modal({ title, onClose, drawer = false, children }: { title: string; onClose: () => void; drawer?: boolean; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className={`fixed inset-0 z-[9999] flex bg-wine-950/60 ${drawer ? 'justify-end' : 'items-end justify-center sm:items-center sm:p-4'}`}
    >
      <button type="button" aria-label="Close" className="absolute inset-0 cursor-default" onClick={onClose} />
      <div className={`relative z-10 w-full overflow-y-auto bg-white ${drawer ? 'h-full max-w-md' : 'max-h-[92vh] rounded-t-lg sm:max-w-lg sm:rounded-lg'}`}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-200 bg-white px-5 py-4">
          <h2 className="text-lg font-extrabold text-wine-900">{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full text-xl text-stone-500 hover:bg-stone-100">×</button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

function Prices({ item, qty = 1 }: { item: { originalPrice: number; offerPrice: number }; qty?: number }) {
  return (
    <div className="mt-2 flex items-center gap-2">
      <span className="text-sm text-stone-400 line-through">{inr(item.originalPrice * qty)}</span>
      <span className="font-extrabold text-wine-700">{inr(item.offerPrice * qty)}</span>
    </div>
  );
}

function HomeImageGallery({ item, imgClassName, initialImage }: { item: MenuItem; imgClassName: string; initialImage?: string }) {
  const itemImages = item.images ?? [item.image];
  const images = initialImage ? [initialImage, ...itemImages.filter((image) => image !== initialImage)] : itemImages;
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  if (images.length === 1) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={images[0]} alt={item.name} className={imgClassName} />
    );
  }

  function showImage(index: number) {
    const element = track.current;
    if (element) element.scrollTo({ left: index * element.clientWidth, behavior: 'smooth' });
  }

  return (
    <div className="relative">
      <div
        ref={track}
        role="region"
        aria-label={`${item.name} photos`}
        tabIndex={0}
        onScroll={(event) => {
          const element = event.currentTarget;
          setActive(Math.round(element.scrollLeft / element.clientWidth));
        }}
        className="homepage-image-track flex snap-x snap-mandatory overflow-x-auto"
      >
        {images.map((src, index) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={`${src}-${index}`} src={src} alt={`${item.name}, photo ${index + 1} of ${images.length}`} draggable={false} loading={index === 0 ? undefined : 'lazy'} className={`${imgClassName} shrink-0 snap-start`} />
        ))}
      </div>
      <button type="button" aria-label={`Previous photo of ${item.name}`} onClick={() => showImage(active - 1)} disabled={active === 0} className="absolute left-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-wine-900 shadow disabled:opacity-40">‹</button>
      <button type="button" aria-label={`Next photo of ${item.name}`} onClick={() => showImage(active + 1)} disabled={active >= images.length - 1} className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-wine-900 shadow disabled:opacity-40">›</button>
      <span className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-black/70 px-2 py-1 text-xs text-white" aria-hidden="true">{active + 1} / {images.length}</span>
    </div>
  );
}

/** Delivery details + "Make payment": saves the order, opens WhatsApp and then the UPI app. */
function Checkout({ lines, menu, onPlaced }: { lines: Line[]; menu: Map<string, MenuItem>; onPlaced?: (order: PlacedOrder) => void }) {
  const [form, setForm] = useState({ name: '', phone: '', address: '', deliveryDate: '', notes: '', locationUrl: '' });
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<PlacedOrder | null>(null);
  const field = (k: keyof typeof form) => ({
    value: form[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value })),
  });

  function shareLocation() {
    if (!navigator.geolocation) return setStatus('Location sharing is not supported by this browser.');
    setStatus('Getting your location…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setForm((f) => ({ ...f, locationUrl: `https://www.google.com/maps?q=${coords.latitude},${coords.longitude}` }));
        setStatus('Delivery location added.');
      },
      () => setStatus('Could not get your location. Please enter the address manually.'),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 300000 },
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus('');
    if (!form.name.trim() || !form.phone.trim() || !form.address.trim()) {
      return setStatus('Please enter your name, phone number and delivery address.');
    }
    if (!normalizePhone(form.phone)) return setStatus('Enter a valid 10-digit Indian mobile number.');
    if (form.deliveryDate && form.deliveryDate < istToday()) return setStatus('Delivery date cannot be in the past.');
    setShowTerms(true);
  }

  async function placeOrder() {
    setShowTerms(false);
    setBusy(true);
    const tab = window.open('', '_blank'); // opened now so popup blockers allow it
    try {
      const res = await fetch('/api/quick-orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...form, items: lines.map((line) => ({ id: line.id, qty: line.qty, variantId: line.variantId, expectedColour: line.colour, expectedPrice: line.unitPrice ?? selectionFor(line, menu)?.offerPrice })) }),
      });
      const data = await res.json().catch(() => ({}));
      if (data.code === 'AGE_REQUIRED') {
        tab?.close();
        window.location.href = '/shop?category=wines';
        return;
      }
      if (!res.ok) throw new Error(data.error || 'Could not save your order.');
      const order: PlacedOrder = {
        orderNo: data.orderNo,
        total: data.total,
        whatsappUrl: data.whatsappUrl,
        paymentUrl: buildUpiPaymentUrl({ amount: data.total, orderNo: data.orderNo }),
      };
      setPlacedOrder(order);
      onPlaced?.(order);
      try {
        if (tab) tab.location.href = order.whatsappUrl;
        window.location.href = order.paymentUrl;
      } catch (error) {
        console.error('Could not open payment or WhatsApp:', error);
      }
    } catch (caught) {
      tab?.close();
      setStatus(caught instanceof Error ? caught.message : 'Could not start payment.');
      setBusy(false);
    }
  }

  if (placedOrder) return <OrderConfirmation order={placedOrder} />;

  return (
    <form onSubmit={submit} className="space-y-4 p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="co-name">Full name *</label>
          <input id="co-name" className="input" maxLength={80} autoComplete="name" placeholder="Your name" {...field('name')} />
        </div>
        <div>
          <label className="label" htmlFor="co-phone">Phone number *</label>
          <input id="co-phone" className="input" maxLength={20} inputMode="tel" autoComplete="tel" placeholder="+91 98765 43210" {...field('phone')} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="co-address">Delivery address *</label>
        <textarea id="co-address" rows={3} maxLength={500} className="input" placeholder="House, street, landmark, pincode" {...field('address')} />
      </div>
      <button type="button" onClick={shareLocation} className="btn btn-outline w-full">
        {form.locationUrl ? 'Update current location' : 'Share my location'}
      </button>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="co-date">Delivery date</label>
          <input id="co-date" type="date" min={istToday()} className="input" {...field('deliveryDate')} />
        </div>
        <div>
          <label className="label" htmlFor="co-notes">Cake message or notes</label>
          <input id="co-notes" className="input" maxLength={500} placeholder="Optional" {...field('notes')} />
        </div>
      </div>
      {status && <p className="text-sm text-stone-700" role="status">{status}</p>}
      <div className="flex items-center justify-between border-t border-stone-200 pt-4">
        <span className="text-sm font-semibold text-stone-600">Order total</span>
        <span className="text-xl font-extrabold text-wine-800">{inr(totalOf(lines, menu))}</span>
      </div>
      <button disabled={busy} className="btn btn-primary w-full !py-3.5">{busy ? 'Processing…' : 'Make payment & confirm'}</button>
      <p className="text-center text-xs text-stone-500">UPI: <span className="font-bold text-wine-800">{MERCART_UPI_ID}</span></p>
      {showTerms && <TermsDialog onCancel={() => setShowTerms(false)} onAgree={placeOrder} />}
    </form>
  );
}

/** A home-page product card: click for details, add to cart, or buy right away. */
export function MenuCard({ item, className, imgClassName, bodyClassName = 'p-3 sm:p-4', compact = false, children }: {
  item: MenuItem; className: string; imgClassName: string; bodyClassName?: string; compact?: boolean; children: ReactNode;
}) {
  const [view, setView] = useState<'details' | 'buy' | null>(null);
  const [qty, setQty] = useState(1);
  const [variantId, setVariantId] = useState(item.variants?.[0]?.id);
  const [message, setMessage] = useState('');
  const selection = menuSelection(item, variantId);
  const hasVariants = !!item.variants?.length;
  const isCandle = item.section === 'candles';
  const close = () => {
    setView(null);
    setQty(1);
    setVariantId(item.variants?.[0]?.id);
    setMessage('');
  };

  function addToCart() {
    if (!selection) {
      setMessage('This colour is no longer available. Refresh the page.');
      return;
    }
    const cart = readCart();
    const line = cart.find((l) => l.id === item.id && l.variantId === variantId);
    const amount = isCandle ? qty : 1;
    if (line && ((line.unitPrice !== undefined && line.unitPrice !== selection.offerPrice) || ('colour' in selection && line.colour !== selection.colour))) {
      setMessage('This selection has changed. Remove it from your cart before adding it again.');
      setView('details');
      return;
    }
    if (line && line.qty + amount > 20) {
      setMessage('You can add up to 20 of each selection.');
      setView('details');
      return;
    }
    if (line) { line.qty += amount; line.unitPrice = selection.offerPrice; }
    else cart.push({ id: item.id, qty: amount, variantId, colour: 'colour' in selection ? selection.colour : undefined, unitPrice: selection.offerPrice });
    writeCart(cart);
    setMessage('');
    close();
  }

  function buyNow() {
    setView(isCandle ? 'details' : 'buy');
  }

  return (
    <article
      className={`${className} cursor-pointer`}
      onClick={(e) => {
        // ignore clicks on controls and on the modals (portals still bubble React events)
        const t = e.target as HTMLElement;
        if (e.currentTarget.contains(t) && !t.closest('button, a, input, textarea, select')) setView('details');
      }}
    >
      <HomeImageGallery item={item} imgClassName={imgClassName} />
      <div className={bodyClassName}>
        {children}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setView('details')} className="btn btn-outline btn-sm w-full">Details</button>
          <button type="button" onClick={() => isCandle ? setView('details') : addToCart()} className="btn btn-primary btn-sm w-full">Add to cart</button>
        </div>
        <button type="button" onClick={buyNow} className={compact ? 'btn btn-primary btn-sm mt-3 w-full' : 'btn btn-primary mt-4 w-full'}>Buy Now</button>
      </div>

      {view === 'details' && (
        <Modal title={item.name} onClose={close}>
          <HomeImageGallery
            key={variantId}
            item={item}
            initialImage={selection && 'image' in selection ? selection.image : undefined}
            imgClassName="aspect-[16/10] w-full object-cover transition sm:aspect-[16/9]"
          />
          <div className="p-5 sm:p-6">
            <p className="text-sm leading-6 text-stone-600">{item.description}</p>
            {selection && <Prices item={selection} />}
            {hasVariants && (
                <fieldset className="mt-5">
                  <legend className="text-sm font-bold text-wine-900">Colour{selection && 'colour' in selection ? `: ${selection.colour}` : ''}</legend>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {item.variants?.map((variant) => (
                      <button key={variant.id} type="button" aria-pressed={variantId === variant.id} onClick={() => { setVariantId(variant.id); setMessage(''); }} className={`flex min-h-11 items-center gap-2 rounded-full border px-3 py-2 text-sm font-semibold transition ${variantId === variant.id ? 'border-wine-700 bg-wine-50 text-wine-900 ring-1 ring-wine-700' : 'border-stone-300 hover:border-wine-500'}`}>
                        <span className="h-6 w-6 rounded-full border border-stone-300" style={{ backgroundColor: variant.swatch }} aria-hidden="true" />{variant.colour}
                      </button>
                    ))}
                  </div>
                </fieldset>
            )}
            {isCandle && (
              <>
                <p className="mt-5 text-sm font-bold text-wine-900">Quantity</p>
                <div className="mt-2 flex w-fit items-center rounded-full border border-stone-300">
                  <button type="button" aria-label="Decrease quantity" disabled={qty <= 1} onClick={() => setQty((q) => Math.max(1, q - 1))} className="h-11 w-11 disabled:opacity-40">−</button>
                  <span className="w-8 text-center text-sm font-bold" aria-live="polite">{qty}</span>
                  <button type="button" aria-label="Increase quantity" disabled={qty >= 20} onClick={() => setQty((q) => Math.min(20, q + 1))} className="h-11 w-11 disabled:opacity-40">+</button>
                </div>
                {selection && <p className="mt-2 text-sm text-stone-600">Total: <strong>{inr(selection.offerPrice * qty)}</strong></p>}
              </>
            )}
            {message && <p role="alert" className="mt-3 text-sm text-red-700">{message}</p>}
            <button type="button" onClick={addToCart} className="btn btn-primary mt-5 w-full">Add to cart</button>
            {isCandle && <button type="button" onClick={() => setView('buy')} className="btn btn-outline mt-2 w-full">Buy now</button>}
          </div>
        </Modal>
      )}

      {view === 'buy' && (
        <Modal title="Checkout" onClose={close}>
          <div className="grid grid-cols-[88px_1fr] gap-4 border-b border-stone-100 p-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={selection && 'image' in selection ? selection.image || item.image : item.image} alt="" className="h-24 w-[88px] rounded-md object-cover" />
            <div>
              <p className="font-bold text-wine-900">{item.name}</p>
              {selection && 'colour' in selection && <p className="text-sm text-stone-600">{selection.colour}</p>}
              {selection && <Prices item={selection} qty={qty} />}
              <div className="mt-3 flex w-fit items-center rounded-full border border-stone-300">
                <button type="button" aria-label="Decrease quantity" onClick={() => setQty((q) => Math.max(1, q - 1))} className="h-9 w-9">−</button>
                <span className="w-8 text-center text-sm font-bold" aria-live="polite">{qty}</span>
                <button type="button" aria-label="Increase quantity" onClick={() => setQty((q) => Math.min(20, q + 1))} className="h-9 w-9">+</button>
              </div>
            </div>
          </div>
          <Checkout lines={[{ id: item.id, qty, variantId, colour: selection && 'colour' in selection ? selection.colour : undefined, unitPrice: selection?.offerPrice }]} menu={new Map([[item.id, item]])} />
        </Modal>
      )}
    </article>
  );
}

/** Header cart icon + cart drawer with checkout. */
export function CartButton({ items, menuAvailable }: { items: MenuItem[]; menuAvailable: boolean }) {
  const [open, setOpen] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<PlacedOrder | null>(null);
  const [cart, setCart] = useState<Line[]>([]);
  const menu = new Map(items.map((item) => [item.id, item]));
  const hasUnavailableItems = cart.some((line) => {
    const selection = selectionFor(line, menu);
    return !selection || (line.unitPrice !== undefined && line.unitPrice !== selection.offerPrice) || ('colour' in selection && line.colour !== selection.colour);
  });
  const count = cart.reduce((s, l) => s + l.qty, 0);

  useEffect(() => {
    const read = () => setCart(readCart());
    read();
    window.addEventListener(CART_EVENT, read);
    window.addEventListener('storage', read);
    return () => {
      window.removeEventListener(CART_EVENT, read);
      window.removeEventListener('storage', read);
    };
  }, []);

  function startCheckout() {
    setCheckout(true);
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="relative flex h-9 w-9 items-center justify-center rounded-full border border-stone-300 bg-white text-wine-800" aria-label={`Cart with ${count} items`}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="9" cy="20" r="1" />
          <circle cx="19" cy="20" r="1" />
          <path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.6L21 7H6" />
        </svg>
        {count > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-wine-700 px-1 text-[10px] font-bold text-white">{count}</span>}
      </button>

      {open && (
        <Modal title="Your cart" drawer onClose={() => { setOpen(false); setCheckout(false); setPlacedOrder(null); }}>
          {placedOrder ? (
            <OrderConfirmation order={placedOrder} />
          ) : !menuAvailable ? (
            <p role="status" className="p-8 text-center text-sm text-stone-500">The menu is temporarily unavailable. Please try again later.</p>
          ) : cart.length === 0 ? (
            <p className="p-8 text-center text-sm text-stone-500">Your cart is empty.</p>
          ) : (
            <>
              <div className="p-4">
                {cart.map((line) => {
                  const item = menu.get(line.id);
                  const selection = selectionFor(line, menu);
                  const unavailable = !selection || (line.unitPrice !== undefined && line.unitPrice !== selection.offerPrice) || ('colour' in selection && line.colour !== selection.colour);
                  return (
                    <article key={`${line.id}:${line.variantId ?? ''}`} className="mb-3 grid grid-cols-[72px_1fr_auto] gap-3 rounded-lg border border-stone-200 p-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {item ? <img src={selection && 'image' in selection ? selection.image || item.image : item.image} alt="" className="h-20 w-[72px] rounded-md object-cover" /> : <div className="h-20 w-[72px] rounded-md bg-stone-100" />}
                      <div>
                        <p className="text-sm font-bold text-wine-900">{item?.name ?? 'Item no longer available'}{line.qty > 1 ? ` × ${line.qty}` : ''}</p>
                        {(line.colour || (selection && 'colour' in selection)) && <p className="text-sm text-stone-600">{line.colour ?? (selection && 'colour' in selection ? selection.colour : '')}</p>}
                        {unavailable && <p className="text-sm text-red-700">Selection or price changed. Remove and add again.</p>}
                        {(line.unitPrice !== undefined || selection) && <p className="mt-1 font-extrabold text-wine-700">{inr((line.unitPrice ?? selection!.offerPrice) * line.qty)}</p>}
                      </div>
                      <button type="button" onClick={() => writeCart(cart.filter((l) => l.id !== line.id || l.variantId !== line.variantId))} className="h-8 text-xs font-bold text-red-600">Remove</button>
                    </article>
                  );
                })}
                {!checkout && (
                  <>
                    <div className="mt-5 flex items-center justify-between border-t border-stone-200 pt-4">
                      <span className="font-bold text-stone-700">Cart total</span>
                      <span className="text-xl font-extrabold text-wine-800">{inr(totalOf(cart, menu))}</span>
                    </div>
                    {hasUnavailableItems && <p role="status" className="mt-2 text-sm text-red-700">Remove unavailable or changed items before checkout.</p>}
                    <button type="button" disabled={hasUnavailableItems} onClick={startCheckout} className="btn btn-primary mt-4 w-full">Checkout</button>
                  </>
                )}
              </div>
              {checkout && !hasUnavailableItems && <Checkout lines={cart} menu={menu} onPlaced={(order) => { setPlacedOrder(order); writeCart([]); }} />}
            </>
          )}
        </Modal>
      )}
    </>
  );
}
