import type { Uuid } from './common.ts';

export interface TenantContext {
  tenant_id: Uuid;
  ownership_arch: import('./enums.ts').OwnershipArch;
  subscription_status: string;
  feature_flags: Record<string, boolean>;
}

export type OutletScope = 'all' | Uuid[];
