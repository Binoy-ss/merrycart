import Link from 'next/link';
import { getSettings } from '@/lib/settings';
import QuickBuy from '@/components/QuickBuy';

export const dynamic = 'force-dynamic';

const CAKES = [
  'Chocolate Truffle Cake', 'Black Forest Cake', 'Red Velvet Cake', 'Butterscotch Cake',
  'Vanilla Cream Cake', 'Pineapple Cake', 'Strawberry Cake', 'Fruit Cake',
  'Blueberry Cake', 'Caramel Cake', 'KitKat Cake', 'Premium Designer Cake',
];

const CANDLES = [
  'Rose Candle', 'Bear Candle', 'Green Holiday Candle', 'Vanilla Candle', 'Lavender Candle', 'Festive Candle',
];

const WINES = ['Red Wine', 'White Wine', 'Sparkling Wine'];

const COMBOS = [
  { name: 'Cake & Candle Celebration', text: 'A celebration cake with a scented candle', image: '/Assets/Cakes/WhatsApp Image 2026-12-12 at 12.39.58 AM.jpeg', originalPrice: 1499, offerPrice: 1199 },
  { name: 'Festive Glow Combo', text: 'Three holiday candles with a festive gift bag', image: '/Assets/Candels/WhatsApp Image 2026-12-12 at 8.28.20 AM (2).jpeg', originalPrice: 1299, offerPrice: 999 },
  { name: 'Wine & Celebration Box', text: 'A wine selection paired with a candle and gift', image: '/Assets/poster.png', originalPrice: 2499, offerPrice: 1999 },
];

const STEPS = [
  { icon: '🛍️', title: 'Pick your treat', text: 'Browse cakes, candles and wines.' },
  { icon: '📱', title: 'Enter your details', text: 'Quick sign-up with your name and mobile number.' },
  { icon: '💬', title: 'Tap Buy Now', text: 'Your order opens in WhatsApp, ready to send.' },
  { icon: '🚚', title: 'We confirm & deliver', text: 'Pay by UPI, bank transfer or on delivery.' },
];

export default async function HomePage() {
  const s = await getSettings();

  return (
    <>
      {/* Cover */}
      <section className="relative overflow-hidden border-b border-stone-200 bg-wine-950">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/Assets/poster.png" alt="Merry Cart festive cakes and gifts" className="h-[520px] w-full object-cover object-center sm:h-[640px] lg:h-[720px]" />
        <div className="absolute inset-x-0 bottom-0 flex justify-center pb-5 sm:pb-8">
          <Link href="#combos" className="btn btn-gold shadow-lg">Explore combo offers</Link>
        </div>
      </section>

      {/* Delivery banner */}
      <div className="delivery-banner" role="region" aria-label="Delivery schedule">
        <div className="delivery-banner-track">
          {[0, 1, 2, 3].map((item) => (
            <span key={item} className="delivery-banner-text">
              The delivery is starting from 20th December to 26th December
              <span className="delivery-banner-dot" aria-hidden="true">•</span>
            </span>
          ))}
        </div>
      </div>

      {/* Combos */}
      <section id="combos" className="border-b border-gold-200 bg-gold-50 py-16 sm:py-20">
        <div className="container-page">
          <div className="mb-8 text-center">
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold-600">Better together</p>
            <h2 className="mt-2 text-3xl font-extrabold sm:text-5xl">Our combo offers</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {COMBOS.map((combo) => (
              <article key={combo.name} className="group overflow-hidden rounded-lg bg-white ring-1 ring-stone-200 transition hover:-translate-y-1 hover:shadow-soft">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={combo.image} alt={combo.name} className="aspect-[4/3] w-full object-cover transition duration-300 group-hover:scale-[1.02]" />
                <div className="p-5">
                  <h3 className="text-lg font-bold">{combo.name}</h3>
                  <p className="mt-2 text-sm text-stone-600">{combo.text}</p>
                  <div className="mt-3 flex items-center gap-3">
                    <span className="text-sm text-stone-400 line-through">₹{combo.originalPrice.toLocaleString('en-IN')}</span>
                    <span className="text-xl font-extrabold text-wine-700">₹{combo.offerPrice.toLocaleString('en-IN')}</span>
                  </div>
                  <QuickBuy item={combo} />
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Cakes */}
      <section id="cakes" className="container-page scroll-mt-28 py-16 sm:py-20">
        <div className="mb-8 text-center">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold-600">Fresh from the bakery</p>
          <h1 className="mt-2 text-3xl font-extrabold sm:text-5xl">Cakes for every celebration</h1>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
          {CAKES.map((name, index) => (
            <article key={name} className="group overflow-hidden rounded-lg bg-white ring-1 ring-stone-200 transition hover:-translate-y-1 hover:shadow-soft">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/Assets/Cakes/WhatsApp Image 2026-12-12 at 12.39.58 AM.jpeg" alt={name} className="aspect-[4/3] w-full object-cover transition duration-300 group-hover:scale-[1.02]" />
              <div className="p-3 sm:p-4">
                <h2 className="text-sm font-bold sm:text-base">{name}</h2>
                <p className="mt-1 text-xs text-stone-500">Celebration collection {index + 1}</p>
                <div className="mt-3 flex items-center gap-2">
                  <span className="text-xs text-stone-400 line-through">₹{(899 + (index % 4) * 200).toLocaleString('en-IN')}</span>
                  <span className="font-extrabold text-wine-700">₹{(699 + (index % 4) * 200).toLocaleString('en-IN')}</span>
                </div>
                <QuickBuy compact item={{ name, description: `Celebration collection ${index + 1}`, image: '/Assets/Cakes/WhatsApp Image 2026-12-12 at 12.39.58 AM.jpeg', originalPrice: 899 + (index % 4) * 200, offerPrice: 699 + (index % 4) * 200 }} />
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Candles */}
      <section className="border-y border-stone-200 bg-white py-16 sm:py-20">
        <div className="container-page">
          <div className="mb-8 text-center">
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold-600">Light up the moment</p>
            <h2 className="mt-2 text-3xl font-extrabold sm:text-5xl">Handpicked candles</h2>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5">
            {CANDLES.map((name, index) => (
              <article key={name} className="group overflow-hidden rounded-lg bg-cream-50 ring-1 ring-stone-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/Assets/Candels/WhatsApp Image 2026-12-12 at 8.28.20 AM${index % 2 === 1 ? ' (1)' : index === 2 ? ' (2)' : ''}.jpeg`} alt={name} className="aspect-square w-full object-cover transition duration-300 group-hover:scale-[1.02]" />
                <div className="p-3 sm:p-4">
                  <h3 className="text-sm font-bold sm:text-base">{name}</h3>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-xs text-stone-400 line-through">₹{399 + (index % 3) * 100}</span>
                    <span className="font-extrabold text-wine-700">₹{299 + (index % 3) * 100}</span>
                  </div>
                  <QuickBuy compact item={{ name, description: 'Handpicked festive candle', image: `/Assets/Candels/WhatsApp Image 2026-12-12 at 8.28.20 AM${index % 2 === 1 ? ' (1)' : index === 2 ? ' (2)' : ''}.jpeg`, originalPrice: 399 + (index % 3) * 100, offerPrice: 299 + (index % 3) * 100 }} />
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Wines */}
      <section className="container-page py-16 sm:py-20">
        <div className="mb-8 text-center">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold-600">For special toasts</p>
          <h2 className="mt-2 text-3xl font-extrabold sm:text-5xl">Wine selection</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {WINES.map((name, index) => (
            <article key={name} className="overflow-hidden rounded-lg bg-wine-950 text-white ring-1 ring-wine-800">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/Assets/Candels/WhatsApp Image 2026-12-12 at 8.28.20 AM${index === 1 ? ' (1)' : index === 2 ? ' (2)' : ''}.jpeg`} alt={name} className="aspect-[4/3] w-full object-cover opacity-90" />
              <div className="p-5">
                <h3 className="text-lg font-bold !text-white">{name}</h3>
                <p className="mt-1 text-sm text-wine-100">Available in selected sizes</p>
                <div className="mt-3 flex items-center gap-3">
                  <span className="text-sm text-wine-200 line-through">₹{[1899, 1699, 2199][index].toLocaleString('en-IN')}</span>
                  <span className="text-xl font-extrabold text-gold-300">₹{[1499, 1399, 1799][index].toLocaleString('en-IN')}</span>
                </div>
                <QuickBuy item={{ name, description: 'Selected wine in available sizes', image: `/Assets/Candels/WhatsApp Image 2026-12-12 at 8.28.20 AM${index === 1 ? ' (1)' : index === 2 ? ' (2)' : ''}.jpeg`, originalPrice: [1899, 1699, 2199][index], offerPrice: [1499, 1399, 1799][index] }} />
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Offers */}
      {(s.offer_title || s.offer_text) && (
        <section className="container-page mt-16">
          <div className="overflow-hidden rounded-3xl bg-gradient-to-r from-gold-200 via-gold-100 to-cream-100 p-8 text-center ring-1 ring-gold-300 sm:p-12">
            <p className="text-3xl" aria-hidden>🎄✨</p>
            <h2 className="mt-2 text-3xl">{s.offer_title}</h2>
            {s.offer_text && <p className="mx-auto mt-3 max-w-2xl text-stone-700">{s.offer_text}</p>}
            <Link href="/shop" className="btn btn-primary mt-6">Order your festive treats</Link>
          </div>
        </section>
      )}

      {/* How to order */}
      <section className="container-page mt-16">
        <h2 className="text-center text-3xl">How to order</h2>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((st, i) => (
            <li key={st.title} className="card p-6 text-center">
              <span className="text-4xl" aria-hidden>{st.icon}</span>
              <p className="mt-3 text-xs font-bold uppercase tracking-wide text-gold-600">Step {i + 1}</p>
              <p className="mt-1 font-serif text-lg text-wine-900">{st.title}</p>
              <p className="mt-1 text-sm text-stone-600">{st.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
