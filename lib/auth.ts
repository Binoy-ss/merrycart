import { redirect } from 'next/navigation';
import { db } from '@/lib/supabase/admin';
import { getSession } from '@/lib/session';
import type { Permission, Role } from '@/lib/permissions';
import type { AppUser } from '@/lib/types';

export async function getCurrentUser(): Promise<AppUser | null> {
  const s = await getSession();
  if (!s) return null;
  const { data } = await db().from('users').select('*').eq('id', s.uid).maybeSingle();
  return (data as AppUser) ?? null;
}

export type AdminContext = { user: AppUser; role: Role };

export async function getAdmin(): Promise<AdminContext | null> {
  const s = await getSession();
  if (!s || (!s.verified && !s.adminPassword)) return null;
  const user = await getCurrentUser();
  if (!user) return null;
  const { data } = await db().from('admin_allowlist').select('role').eq('phone', user.phone).maybeSingle();
  if (!data || (data.role !== 'owner' && data.role !== 'staff')) return null;
  return { user, role: data.role as Role };
}

export async function requireAdmin(_perm: Permission = 'dashboard'): Promise<AdminContext> {
  redirect('/');
}
