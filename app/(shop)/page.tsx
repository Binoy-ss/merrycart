import Link from 'next/link';
import { getSettings } from '@/lib/settings';
import { getHomepageDataForDisplay } from '@/lib/homepage-menu';
import { MenuCard } from '@/components/Storefront';

export const dynamic = 'force-dynamic';

const STEPS = [
  { icon: '🛍️', title: 'Pick your treat', text: 'Browse cakes, candles and wines.' },
  { icon: '📱', title: 'Enter your details', text: 'Checkout as a guest with your name and mobile number.' },
  { icon: '💬', title: 'Pay and confirm', text: 'Your UPI app opens for payment and WhatsApp opens with your order details.' },
  { icon: '🚚', title: 'We confirm & deliver', text: 'Pay by UPI, bank transfer or on delivery.' },
];

const CARD = 'group overflow-hidden rounded-lg bg-white ring-1 ring-stone-200 transition hover:-translate-y-1 hover:shadow-soft';
const IMG = 'w-full object-cover transition duration-300 group-hover:scale-[1.02]';

function Heading({ kicker, title, as: H = 'h2' }: { kicker: string; title: string; as?: 'h1' | 'h2' }) {
  return (
    <div className="mb-8 text-center">
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold-600">{kicker}</p>
      <H className="mt-2 text-3xl font-extrabold sm:text-5xl">{title}</H>
    </div>
  );
}

function Price({ original, offer, dark = false }: { original: number; offer: number; dark?: boolean }) {
  return (
    <div className="mt-3 flex items-center gap-2">
      <span className={`text-xs line-through ${dark ? 'text-wine-200' : 'text-stone-400'}`}>₹{original.toLocaleString('en-IN')}</span>
      <span className={`font-extrabold ${dark ? 'text-xl text-gold-300' : 'text-wine-700'}`}>₹{offer.toLocaleString('en-IN')}</span>
    </div>
  );
}

export default async function HomePage() {
  const [s, data] = await Promise.all([getSettings(), getHomepageDataForDisplay()]);
  const menu = data?.items ?? null;
  const combos = (menu ?? []).filter((c) => c.section === 'combos' && (s.wine_enabled || c.kind !== 'wines'));
  const cakes = (menu ?? []).filter((c) => c.section === 'cakes');
  const candles = (menu ?? []).filter((c) => c.section === 'candles');
  const wines = (menu ?? []).filter((c) => c.section === 'wines');

  return (
    <>
      {/* Cover */}
      <section className="relative overflow-hidden border-b border-stone-200 bg-wine-950">
        <picture>
          <source media="(max-width: 639px)" srcSet="/Assets/mobilecoveimage.jpg" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/Assets/poster.png" alt="Merry Cart festive cakes and gifts" className="h-auto w-full object-cover object-center sm:h-[640px] lg:h-[720px]" />
        </picture>
        <div className="flex justify-center py-4 sm:absolute sm:inset-x-0 sm:bottom-0 sm:py-0 sm:pb-8">
          <Link href="#combos" className="btn btn-gold shadow-lg">Explore combo offers</Link>
        </div>
      </section>

      {/* Delivery banner */}
      <div className="delivery-banner" role="region" aria-label="Delivery information">
        <div className="delivery-banner-track">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="delivery-banner-text">
              The delivery is starting from 20th December to 26th December
              <span className="delivery-banner-dot" aria-hidden="true">•</span>
              A delivery charge of ₹15 will be applicable to every order.
              <span className="delivery-banner-dot" aria-hidden="true">•</span>
            </span>
          ))}
        </div>
      </div>

      {menu ? <>
      <section id="combos" className="border-b border-gold-200 bg-gold-50 py-16 sm:py-20">
        <div className="container-page">
          <Heading kicker="Better together" title="Our combo offers" />
          <div className="grid gap-4 sm:grid-cols-3">
            {combos.map((c) => (
              <MenuCard key={c.id} item={c} className={CARD} imgClassName={`aspect-[4/3] ${IMG}`} bodyClassName="p-5">
                <h3 className="text-lg font-bold">{c.name}</h3>
                <p className="mt-2 text-sm text-stone-600">{c.description}</p>
                <Price original={c.originalPrice} offer={c.offerPrice} />
              </MenuCard>
            ))}
          </div>
        </div>
      </section>

      <section id="cakes" className="container-page scroll-mt-28 py-16 sm:py-20">
        <Heading as="h1" kicker="Fresh from the bakery" title="Cakes for every celebration" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
          {cakes.map((c) => (
            <MenuCard key={c.id} item={c} compact className={CARD} imgClassName={`aspect-[4/3] ${IMG}`}>
              <h2 className="text-sm font-bold sm:text-base">{c.name}</h2>
              <p className="mt-1 text-xs text-stone-500">{c.description}</p>
              <Price original={c.originalPrice} offer={c.offerPrice} />
            </MenuCard>
          ))}
        </div>
      </section>

      <section className="border-y border-stone-200 bg-white py-16 sm:py-20">
        <div className="container-page">
          <Heading kicker="Light up the moment" title="Handpicked candles" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5">
            {candles.map((c) => (
              <MenuCard key={c.id} item={c} compact className="group overflow-hidden rounded-lg bg-cream-50 ring-1 ring-stone-200" imgClassName={`aspect-square ${IMG}`}>
                <h3 className="text-sm font-bold sm:text-base">{c.name}</h3>
                <p className="mt-1 text-xs text-stone-500">{c.description}</p>
                {c.variants?.length ? (
                  <p className="mt-3 font-extrabold text-wine-700">
                    {new Set(c.variants.map((variant) => variant.offerPrice)).size > 1 ? 'From ' : ''}₹{Math.min(...c.variants.map((variant) => variant.offerPrice)).toLocaleString('en-IN')}
                  </p>
                ) : <Price original={c.originalPrice} offer={c.offerPrice} />}
              </MenuCard>
            ))}
          </div>
        </div>
      </section>

      {s.wine_enabled && (
        <section className="container-page py-16 sm:py-20">
          <Heading kicker="For special toasts" title="Wine selection" />
          <div className="grid gap-4 sm:grid-cols-3">
            {wines.map((w) => (
              <MenuCard key={w.id} item={w} className="overflow-hidden rounded-lg bg-wine-950 text-white ring-1 ring-wine-800" imgClassName="aspect-[4/3] w-full object-cover opacity-90" bodyClassName="p-5">
                <h3 className="text-lg font-bold !text-white">{w.name}</h3>
                <p className="mt-1 text-sm text-wine-100">{w.description}</p>
                <Price original={w.originalPrice} offer={w.offerPrice} dark />
              </MenuCard>
            ))}
          </div>
        </section>
      )}
      {data?.sections.filter((section) => s.wine_enabled || section.kind !== 'wines').map((section) => (
        <section key={section.id} id={section.id} className="container-page scroll-mt-28 py-16 sm:py-20">
          <h2 className="mb-8 text-center text-3xl font-extrabold sm:text-5xl">{section.label}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5">
            {menu.filter((item) => item.section === section.id && (s.wine_enabled || item.kind !== 'wines')).map((item) => (
              <MenuCard key={item.id} item={item} compact className={CARD} imgClassName={`aspect-[4/3] ${IMG}`}>
                <h3 className="text-sm font-bold sm:text-base">{item.name}</h3>
                <p className="mt-1 text-xs text-stone-500">{item.description}</p>
                {item.variants?.length ? (
                  <p className="mt-3 font-extrabold text-wine-700">
                    {new Set(item.variants.map((variant) => variant.offerPrice)).size > 1 ? 'From ' : ''}₹{Math.min(...item.variants.map((variant) => variant.offerPrice)).toLocaleString('en-IN')}
                  </p>
                ) : <Price original={item.originalPrice} offer={item.offerPrice} />}
              </MenuCard>
            ))}
          </div>
        </section>
      ))}
      </> : (
        <p id="combos" role="status" className="container-page py-12 text-center text-stone-700">The menu is temporarily unavailable. Please try again later.</p>
      )}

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
