import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import DirectSignup from '@/components/DirectSignup';
import { getCurrentUser } from '@/lib/auth';
import { safeNext } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Login', robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: { next?: string } }) {
  const next = safeNext(searchParams.next, '/');
  const user = await getCurrentUser().catch(() => null);
  if (user) redirect(next);
  return (
    <div className="container-page py-12">
      <DirectSignup />
    </div>
  );
}
