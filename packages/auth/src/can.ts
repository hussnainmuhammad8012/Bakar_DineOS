export type PermissionKey = string;

export interface AuthUser {
  id: string;
  tenant_id?: string;
  role_keys: string[];
  role_permissions: Record<string, string[]>;
  overrides: {
    permission_key: string;
    effect: 'grant' | 'revoke';
  }[];
  outlet_scope: 'all' | string[];
}

function inOutletScope(user: AuthUser, resource?: { outlet_id?: string }): boolean {
  if (user.outlet_scope === 'all') return true;
  if (!resource || !resource.outlet_id) return true; // Global actions
  return user.outlet_scope.includes(resource.outlet_id);
}

export function can(user: AuthUser, permission: PermissionKey, resource?: { outlet_id?: string }): boolean {
  // 1. Revoke override wins
  const override = user.overrides.find(o => o.permission_key === permission);
  if (override?.effect === 'revoke') return false;
  if (override?.effect === 'grant') return inOutletScope(user, resource);

  // 2. Role permission set
  const inRole = user.role_keys.some(r => user.role_permissions[r]?.includes(permission));
  if (!inRole) return false;

  // 3. Outlet scope
  return inOutletScope(user, resource);
}
