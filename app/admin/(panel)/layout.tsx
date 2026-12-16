import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { can, type Permission } from '@/lib/permissions';
import { prettyPhone } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const NAV: { href: string; label: string; perm: Permission; icon: string }[] = [
  { href: '/admin', label: 'Dashboard', perm: 'dashboard', icon: '📊' },
  { href: '/admin/orders', label: 'Orders', perm: 'orders', icon: '🧾' },
  { href: '/admin/payments', label: 'Payments', perm: 'payments', icon: '💰' },
  { href: '/admin/products', label: 'Products', perm: 'products', icon: '🎂' },
  { href: '/admin/homepage', label: 'Homepage grids', perm: 'products', icon: '🖼️' },
  { href: '/admin/categories', label: 'Categories', perm: 'categories', icon: '🗂️' },
  { href: '/admin/customers', label: 'Customers', perm: 'customers', icon: '👥' },
  { href: '/admin/settings', label: 'Settings', perm: 'settings', icon: '⚙️' },
];

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin('dashboard');
  const links = NAV.filter((n) => can(admin.role, n.perm));

  return (
    <div className="min-h-screen bg-stone-50 lg:flex">
      <aside className="no-print bg-wine-950 text-wine-100 lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:shrink-0">
        <div className="flex items-center justify-between px-4 py-3 lg:block lg:py-5">
          <p className="font-serif text-lg text-gold-300">Shop dashboard</p>
          <p className="hidden text-xs text-wine-300 lg:mt-1 lg:block">
            {admin.user.name || prettyPhone(admin.user.phone)} · <span className="capitalize">{admin.role}</span>
          </p>
          <form action="/api/auth/logout" method="post" className="lg:hidden">
            <button className="text-xs text-wine-200 underline">Logout</button>
          </form>
        </div>
        <nav aria-label="Admin" className="flex gap-1 overflow-x-auto px-2 pb-2 lg:flex-col lg:px-3">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-wine-100 hover:bg-wine-800">
              <span aria-hidden>{l.icon}</span>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="mt-6 hidden space-y-2 px-4 lg:block">
          <Link href="/" target="_blank" className="block text-xs text-wine-300 hover:text-white">View website ↗</Link>
          <form action="/api/auth/logout" method="post">
            <button className="text-xs text-wine-300 hover:text-white">Logout</button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}
