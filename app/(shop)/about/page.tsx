import type { Metadata } from 'next';
import { getSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'About & contact' };

export default async function AboutPage() {
  const s = await getSettings();
  // only allow Google Maps embeds
  const map = s.map_embed_url.startsWith('https://www.google.com/maps/embed') ? s.map_embed_url : '';

  return (
    <div className="container-page max-w-4xl py-10">
      <h1 className="text-3xl sm:text-4xl">About {s.shop_name}</h1>
      <p className="mt-3 text-lg text-stone-700">{s.tagline}. Every cake is baked fresh to order, every candle is hand-poured, and our wines are chosen for celebrations.</p>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <div className="card space-y-5 p-6">
          <h2 className="text-xl">Contact</h2>
          {s.address && (
            <div>
              <p className="label">Address</p>
              <p className="text-stone-700">{s.address}</p>
            </div>
          )}
          {s.phone && (
            <div>
              <p className="label">Phone</p>
              <a href={`tel:${s.phone.replace(/\s/g, '')}`} className="text-wine-700 hover:underline">{s.phone}</a>
            </div>
          )}
          {s.working_hours && (
            <div>
              <p className="label">Timings</p>
              <p className="text-stone-700">{s.working_hours}</p>
            </div>
          )}
          {s.whatsapp_number && (
            <a href={`https://wa.me/${s.whatsapp_number}`} target="_blank" rel="noopener noreferrer" className="btn btn-primary">Message us on WhatsApp</a>
          )}
        </div>

        <div className="card overflow-hidden">
          {map ? (
            <iframe title="Shop location map" src={map} className="h-full min-h-[320px] w-full border-0" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
          ) : (
            <div className="flex h-full min-h-[240px] items-center justify-center bg-cream-100 p-6 text-center text-sm text-stone-500">
              Map coming soon. Add a Google Maps embed link in Admin → Settings.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
