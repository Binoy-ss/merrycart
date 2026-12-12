import { redirect } from 'next/navigation';
import { db } from '@/lib/supabase/admin';
import { getSession } from '@/lib/session';
import { can, type Permission, type Role } from '@/lib/permissions';
import type { AppUser } from '@/lib/types';

export async function getCurrentUser(): Promise<AppUser | null> {
  const s = await getSession();
  if (!s) return null;
  const { data } = await db().from('users').select('*').eq('id', s.uid).maybeSingle();
  return (data as AppUser) ?? null;
}

export type AdminContext = { user: AppUser; role: Role };

/**
 * Admin = OTP-verified session whose phone is (still) on the admin allowlist. Re-checked on every request.
 * Sessions from the no-OTP customer signup are never admin, even for an allow-listed number.
 */
export async function getAdmin(): Promise<AdminContext | null> {
  const s = await getSession();
  if (!s?.verified) return null;
  const user = await getCurrentUser();
  if (!user) return null;
  const { data } = await db().from('admin_allowlist').select('role').eq('phone', user.phone).maybeSingle();
  if (!data || (data.role !== 'owner' && data.role !== 'staff')) return null;
  return { user, role: data.role as Role };
}

/** For pages and server actions. Redirects when not allowed. */
export async function requireAdmin(perm: Permission = 'dashboard'): Promise<AdminContext> {
  const admin = await getAdmin();
  if (!admin) redirect('/admin/login');
  if (!can(admin.role, perm)) redirect('/admin?denied=1');
  return admin;
}
