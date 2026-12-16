import Link from 'next/link';
import { getSettings } from '@/lib/settings';
import { getCategories } from '@/lib/catalog';

export default async function Footer() {
  const [s, categories] = await Promise.all([getSettings(), getCategories()]);
  const waLink = s.whatsapp_number ? `https://wa.me/${s.whatsapp_number}` : null;

  return (
    <footer className="mt-20 bg-wine-950 text-wine-100">
      <div className="container-page grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/Assets/logo.png" alt="Merry Cart" className="h-auto w-40 rounded bg-white p-2 object-contain" />
          <p className="mt-2 text-sm text-wine-200/80">{s.tagline}</p>
        </div>
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-gold-300">Shop</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/shop" className="hover:text-white">All products</Link></li>
            {categories.map((c) => (
              <li key={c.id}><Link href={`/shop?category=${c.slug}`} className="hover:text-white">{c.name}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-gold-300">Visit us</p>
          <address className="mt-3 space-y-2 text-sm not-italic text-wine-200/90">
            <p className="font-semibold text-gold-300">Delivery start from 20-26 only.</p>
            <p>A delivery charge of ₹15 will be applicable to every order.</p>
            <a
              href="https://maps.app.goo.gl/dsKxuMad9g5kdCU36"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block font-semibold text-gold-300 underline underline-offset-4 hover:text-gold-100"
            >
              Open location in Google Maps
            </a>
            <div className="mt-3 overflow-hidden rounded-lg ring-1 ring-wine-700">
              <iframe
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d318.36714841905723!2d77.0993035084179!3d8.340092088850216!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3b05a93d4985f051%3A0x4e8fb47494a80021!2sV%20M%20M%20CSI%20Church%20Venkadump!5e1!3m2!1sen!2sin!4v1797061810033!5m2!1sen!2sin"
                title="Merry Cart location"
                width="600"
                height="450"
                loading="lazy"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                className="aspect-[4/3] h-auto w-full"
              />
            </div>
          </address>
        </div>
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-gold-300">Order on WhatsApp</p>
          <p className="mt-3 text-sm text-wine-200/90">Pick a product and tap Buy Now to open UPI for payment and WhatsApp for confirmation.</p>
          {waLink && (
            <a href={waLink} target="_blank" rel="noopener noreferrer" className="btn btn-gold btn-sm mt-3">Chat with us</a>
          )}
        </div>
      </div>
      <div className="border-t border-wine-800">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-wine-300 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {s.shop_name}. All rights reserved.</p>
          <Link href="/terms" className="underline underline-offset-4 hover:text-white">Terms &amp; Conditions</Link>
          {s.wine_enabled && <p>Wine sold to customers of legal age only. Subject to local licensing laws.</p>}
        </div>
      </div>
    </footer>
  );
}
