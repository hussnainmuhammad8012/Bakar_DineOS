import type { OwnershipArch } from './enums.ts';
import type { Uuid } from './common.ts';

// ─── Auth context types ───────────────────────────────────────────────────────

export interface AuthUser {
  id: Uuid;
  tenant_id: Uuid;
  email: string | null;
  phone: string | null;
  full_name: string;
  role_keys: string[];
  outlet_scope: 'all' | Uuid[];
  shift_session_id: Uuid | null;
  device_id: Uuid | null;
  overrides: Array<{
    permission_key: string;
    effect: 'grant' | 'revoke';
  }>;
  role_permissions: Record<string, string[]>;
  preferred_locale: 'en-PK' | 'ur-PK';
  is_blocked: boolean;
}

export interface SuperAdminUser {
  id: Uuid;
  email: string;
  full_name: string;
  role: 'owner' | 'support' | 'billing' | 'readonly';
}

// JWT payload shapes (what is encoded in the token)
export interface DashboardJwtPayload {
  iss: 'api';
  aud: 'web';
  sub: Uuid; // user_id
  tenant_id: Uuid;
  role_keys: string[];
  outlet_scope: 'all' | Uuid[];
  shift_session_id: Uuid | null;
  jti: Uuid;
  iat: number;
  exp: number;
}

export interface PosJwtPayload {
  iss: 'api';
  aud: 'pos';
  sub: Uuid; // user_id
  tenant_id: Uuid;
  outlet_id: Uuid;
  role_keys: string[];
  shift_session_id: Uuid;
  device_id: Uuid;
  jti: Uuid;
  iat: number;
  exp: number;
}

export interface SuperAdminJwtPayload {
  iss: 'superadmin-api';
  aud: 'superadmin-web';
  sub: Uuid; // superadmin_user_id
  role: 'owner' | 'support' | 'billing' | 'readonly';
  jti: Uuid;
  iat: number;
  exp: number;
}

// Tenant context resolved from JWT + DB at request time
export interface TenantContext {
  tenant_id: Uuid;
  ownership_arch: OwnershipArch;
  subscription_status: string;
  feature_flags: Record<string, boolean>;
}
