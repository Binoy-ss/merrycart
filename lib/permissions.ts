export type Role = 'owner' | 'staff';

export type Permission =
  | 'dashboard'
  | 'orders' // view/update orders, record payments on an order
  | 'payments' // payments summary + export
  | 'products' // add / edit / hide products, bulk actions
  | 'products_delete'
  | 'categories'
  | 'customers'
  | 'settings'; // shop settings + admin allowlist

/**
 * Single source of truth for who can do what.
 * Enforced on the server (pages, server actions and route handlers),
 * the UI only hides links for convenience.
 */
const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  owner: ['dashboard', 'orders', 'payments', 'products', 'products_delete', 'categories', 'customers', 'settings'],
  staff: ['dashboard', 'orders', 'customers'],
};

export function can(role: Role | null | undefined, perm: Permission) {
  return !!role && ROLE_PERMISSIONS[role]?.includes(perm);
}
