export const ROLE_PERMISSION_DEFAULTS: Record<string, string[]> = {
  owner: [
    'order:create',
    'order:void',
    'order:refund',
    'menu:edit',
    'inventory:adjust',
    'reports:view:sales',
    'reports:view:financial',
    'user:create',
    'user:block',
    'settings:feature_flags',
  ],
  manager: [
    'order:create',
    'order:void', // requires PIN override normally
    'order:refund', // requires PIN override normally
    'menu:edit',
    'inventory:adjust',
    'reports:view:sales',
    'reports:view:financial',
    'user:create', // requires PIN override
    'user:block', // requires PIN override
  ],
  cashier: [
    'order:create',
    'order:void', // * with manager override
    'order:refund', // * with manager override
  ],
  waiter: [
    'order:create',
  ],
  kitchen: [],
  store: [
    'inventory:adjust',
  ],
  dispatcher: [],
  rider: [],
  partner: [
    'reports:view:sales',
    'reports:view:financial',
  ],
  hq_admin: [
    'menu:edit',
    'menu:push_to_branches',
    'reports:view:sales',
    'reports:view:financial',
  ],
  franchisee: [
    'menu:edit', // own outlets only
    'inventory:adjust', // own outlets only
    'reports:view:sales', // own
    'reports:view:financial', // own
    'user:create', // *
    'user:block', // *
  ],
  superadmin: [
    'superadmin:*'
  ],
  auditor: [
    'order:view',
    'menu:view',
    'inventory:view',
    'reports:view:sales',
    'reports:view:financial',
    'reports:view:inventory',
    'reports:view:staff',
    'compliance:view',
    'compliance:audit_export',
    'kitchen:view_tickets',
    'audit:flag:write',
  ],
};
