import { requireAdmin } from '@/lib/auth';
import { db } from '@/lib/supabase/admin';
import { getSettings } from '@/lib/settings';
import { prettyPhone } from '@/lib/utils';
import Flash from '@/components/admin/Flash';
import ImageManager from '@/components/admin/ImageManager';
import { addAdmin, removeAdmin, saveSettings } from './actions';

export const dynamic = 'force-dynamic';

export default async function SettingsPage({ searchParams }: { searchParams: { saved?: string; error?: string } }) {
  const me = await requireAdmin('settings');
  const s = await getSettings();
  const { data: team } = await db().from('admin_allowlist').select('*').order('created_at');

  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <h1 className="text-3xl">Settings</h1>
        <p className="text-sm text-stone-500">Changes go live on the website immediately.</p>
      </div>
      <Flash sp={searchParams} />

      <form action={saveSettings} className="space-y-6">
        <section className="card grid gap-4 p-5 sm:grid-cols-2">
          <h2 className="text-xl sm:col-span-2">Shop details</h2>
          <div><label className="label" htmlFor="shop_name">Shop name</label><input id="shop_name" name="shop_name" required className="input" defaultValue={s.shop_name} /></div>
          <div><label className="label" htmlFor="tagline">Tagline</label><input id="tagline" name="tagline" className="input" defaultValue={s.tagline} /></div>
          <div>
            <label className="label" htmlFor="whatsapp_number">WhatsApp number (with country code)</label>
            <input id="whatsapp_number" name="whatsapp_number" inputMode="numeric" className="input" placeholder="919876543210" defaultValue={s.whatsapp_number} />
            <p className="mt-1 text-xs text-stone-500">Customers&apos; Buy Now opens a chat with this number.</p>
          </div>
          <div><label className="label" htmlFor="phone">Phone shown on website</label><input id="phone" name="phone" className="input" defaultValue={s.phone} /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="address">Address</label><textarea id="address" name="address" rows={2} className="input" defaultValue={s.address} /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="working_hours">Working hours</label><input id="working_hours" name="working_hours" className="input" defaultValue={s.working_hours} /></div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="map_embed_url">Google Maps embed link (optional)</label>
            <input id="map_embed_url" name="map_embed_url" className="input" placeholder="https://www.google.com/maps/embed?pb=..." defaultValue={s.map_embed_url} />
            <p className="mt-1 text-xs text-stone-500">Google Maps → Share → Embed a map → copy the src link from the code.</p>
          </div>
          <div className="sm:col-span-2"><ImageManager name="logo" initial={s.logo_url ? [s.logo_url] : []} max={1} folder="branding" label="Logo" /></div>
        </section>

        <section className="card grid gap-4 p-5">
          <h2 className="text-xl">Home page</h2>
          <div><label className="label" htmlFor="hero_title">Hero headline</label><input id="hero_title" name="hero_title" className="input" defaultValue={s.hero_title} /></div>
          <div><label className="label" htmlFor="hero_subtitle">Hero sub-text</label><textarea id="hero_subtitle" name="hero_subtitle" rows={2} className="input" defaultValue={s.hero_subtitle} /></div>
          <div><label className="label" htmlFor="offer_title">Offers section title</label><input id="offer_title" name="offer_title" className="input" defaultValue={s.offer_title} /></div>
          <div><label className="label" htmlFor="offer_text">Offers text</label><textarea id="offer_text" name="offer_text" rows={2} className="input" defaultValue={s.offer_text} /></div>
          <ImageManager name="banners" initial={s.banners} max={5} folder="branding" label="Banner images (first one is used in the hero)" />
        </section>

        <section className="card grid gap-4 p-5">
          <h2 className="text-xl">Wine &amp; stock</h2>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" name="wine_enabled" defaultChecked={s.wine_enabled} className="mt-1 h-4 w-4 accent-wine-700" />
            <span><strong>Sell wines on the website</strong><br /><span className="text-stone-500">Switch off to hide the Wines category and block wine orders everywhere (for example if your licence does not allow online sales).</span></span>
          </label>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" name="age_gate_enabled" defaultChecked={s.age_gate_enabled} className="mt-1 h-4 w-4 accent-wine-700" />
            <span><strong>Ask for age confirmation before showing wines</strong><br /><span className="text-stone-500">Recommended. Customers must be 23 or older (Kerala).</span></span>
          </label>
          <div className="max-w-[12rem]">
            <label className="label" htmlFor="low_stock_threshold">Low-stock warning at</label>
            <input id="low_stock_threshold" name="low_stock_threshold" type="number" min="0" className="input" defaultValue={s.low_stock_threshold} />
          </div>
          <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">Selling and delivering alcohol in Kerala is strictly regulated. Please confirm your licence conditions with the Excise Department before offering wine online.</p>
        </section>

        <button className="btn btn-primary">Save settings</button>
      </form>

      <section className="card p-5">
        <h2 className="text-xl">Team access</h2>
        <p className="mt-1 text-sm text-stone-500">Only these mobile numbers can sign in to the dashboard. <strong>Owner</strong> = full access. <strong>Staff</strong> = orders, payments on orders and customers only.</p>
        <ul className="mt-4 divide-y divide-stone-100">
          {(team ?? []).map((t: any) => (
            <li key={t.phone} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span>{t.name || 'Unnamed'} · {prettyPhone(t.phone)} <span className="badge ml-1 bg-wine-50 capitalize text-wine-700">{t.role}</span></span>
              {t.phone !== me.user.phone && (
                <form action={removeAdmin}><input type="hidden" name="phone" value={t.phone} /><button className="text-xs text-red-600 underline">Remove</button></form>
              )}
            </li>
          ))}
        </ul>
        <form action={addAdmin} className="mt-4 grid gap-3 border-t border-stone-100 pt-4 sm:grid-cols-[1fr_1fr_8rem_auto]">
          <div><label className="label" htmlFor="a_name">Name</label><input id="a_name" name="name" className="input" /></div>
          <div><label className="label" htmlFor="a_phone">Mobile number</label><input id="a_phone" name="phone" required inputMode="numeric" className="input" placeholder="98765 43210" /></div>
          <div>
            <label className="label" htmlFor="a_role">Role</label>
            <select id="a_role" name="role" className="input" defaultValue="staff"><option value="staff">Staff</option><option value="owner">Owner</option></select>
          </div>
          <div className="flex items-end"><button className="btn btn-outline btn-sm mb-1">Add</button></div>
        </form>
      </section>
    </div>
  );
}
