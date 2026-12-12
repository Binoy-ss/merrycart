import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import OtpLogin from '@/components/OtpLogin';
import { getAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Admin login', robots: { index: false, follow: false } };

export default async function AdminLoginPage() {
  const admin = await getAdmin().catch(() => null);
  if (admin) redirect('/admin');
  return (
    <div className="flex min-h-screen items-center justify-center bg-cream-100 px-4 py-12">
      <div className="w-full max-w-md">
        <p className="mb-4 text-center font-serif text-2xl text-wine-800">Shop dashboard</p>
        <OtpLogin purpose="admin" next="/admin" />
        <p className="mt-4 text-center text-xs text-stone-500">Only phone numbers added by the shop owner can sign in here.</p>
      </div>
    </div>
  );
}
