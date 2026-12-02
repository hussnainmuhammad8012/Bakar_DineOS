/**
 * Role-Based Access Control for web-dashboard routes.
 * See DESIGN_GUIDE.md and QSR_Roles_AccessControl.md for role definitions.
 */

export const ROLE_ROUTES: Record<string, string[]> = {
  owner: [
    '/', '/home', '/outlets', '/outlets/[outletId]/config',
    '/outlets/[outletId]/menu', '/brands', '/brands/[brandId]/menu',
    '/menu', '/users', '/finance', '/finance/ledger',
    '/finance/reports', '/finance/tax', '/finance/expenses',
    '/finance/refunds', '/finance/salary',
    '/inventory', '/inventory/branches', '/inventory/waste', '/inventory/movements',
    '/inventory/purchase-orders', '/inventory/vendors',
    '/inventory/stock-take', '/orders', '/reports',
    '/marketing/promotions', '/loyalty', '/reviews', '/recipes', '/kitchen-monitor', '/rider-performance',
    '/compliance', '/compliance/test', '/settings',
    '/settings/notifications', '/settings/receipt-template',
    '/audit', '/audit/transactions', '/audit/refunds', '/combined', '/shifts',
    '/audit/discounts', '/audit/staff-activity', '/audit/flags',
  ],
  outlet_manager: [
    '/', '/home', '/manager', '/orders', '/inventory',
    '/inventory/branches', '/inventory/waste',
    '/inventory/stock-take', '/inventory/vendors', '/inventory/movements',
    '/menu', '/users', '/settings', '/settings/notifications',
    '/reviews', '/reports',
    '/staff', '/staff/performance', '/staff/shifts',
    '/floor', '/floor/layout', '/floor/tables',
    '/kitchen-monitor', '/rider-performance',
    '/approvals', '/eod',
  ],
  store_keeper: [
    '/', '/home', '/inventory', '/inventory/branches', '/inventory/waste',
    '/inventory/purchase-orders', '/inventory/vendors', '/inventory/stock-take',
    '/settings', '/settings/notifications', '/shifts',
  ],
  accountant: [
    '/', '/home', '/finance', '/finance/ledger',
    '/finance/reports', '/finance/tax',
    '/finance/expenses', '/finance/refunds',
    '/finance/salary', '/orders', '/reports',
    '/settings', '/settings/notifications', '/combined',
  ],
  auditor: [
    '/', '/home', '/audit', '/audit/transactions',
    '/audit/refunds', '/audit/discounts',
    '/audit/staff-activity', '/audit/flags',
    '/finance', '/finance/ledger',
    '/orders', '/reports', '/inventory', '/inventory/movements',
    '/settings', '/settings/notifications', '/combined',
  ],
  brand_manager: [
    '/', '/home', '/brands', '/brands/[brandId]/menu',
    '/menu', '/outlets', '/reports',
    '/settings', '/settings/notifications',
  ],
};

export function canAccess(roleKeys: string[], path: string): boolean {
  const aliases: Record<string, string> = {
    admin: 'owner',
    manager: 'outlet_manager',
    inventory: 'store_keeper',
    brand_hq: 'brand_manager',
  };
  const normalizedRoles = new Set(roleKeys.map((role) => aliases[role] ?? role));

  for (const role of normalizedRoles) {
    const allowed = ROLE_ROUTES[role] ?? [];
    for (const route of allowed) {
      const routePattern = route.replace(/\[.*?\]/g, '[^/]+');
      const regex = new RegExp(`^${routePattern}/**
 * Role-Based Access Control for web-dashboard routes.
 * See DESIGN_GUIDE.md and QSR_Roles_AccessControl.md for role definitions.
 */

export const ROLE_ROUTES: Record<string, string[]> = {
  owner: [
    '/', '/home', '/outlets', '/outlets/[outletId]/config',
    '/outlets/[outletId]/menu', '/brands', '/brands/[brandId]/menu',
    '/menu', '/users', '/finance', '/finance/ledger',
    '/finance/reports', '/finance/tax', '/finance/expenses',
    '/finance/refunds', '/finance/salary',
    '/inventory', '/inventory/branches', '/inventory/waste', '/inventory/movements',
    '/inventory/purchase-orders', '/inventory/vendors',
    '/inventory/stock-take', '/orders', '/reports',
    '/marketing/promotions', '/loyalty', '/reviews', '/recipes', '/kitchen-monitor', '/rider-performance',
    '/compliance', '/compliance/test', '/settings',
    '/settings/notifications', '/settings/receipt-template',
    '/audit', '/audit/transactions', '/audit/refunds', '/combined', '/shifts',
    '/audit/discounts', '/audit/staff-activity', '/audit/flags',
  ],
  outlet_manager: [
    '/', '/home', '/manager', '/orders', '/inventory',
    '/inventory/branches', '/inventory/waste',
    '/inventory/stock-take', '/inventory/vendors', '/inventory/movements',
    '/menu', '/users', '/settings', '/settings/notifications',
    '/reviews', '/reports',
    '/staff', '/staff/performance', '/staff/shifts',
    '/floor', '/floor/layout', '/floor/tables',
    '/kitchen-monitor', '/rider-performance',
    '/approvals', '/eod',
  ],
  store_keeper: [
    '/', '/home', '/inventory', '/inventory/branches', '/inventory/waste',
    '/inventory/purchase-orders', '/inventory/vendors', '/inventory/stock-take',
    '/settings', '/settings/notifications', '/shifts',
  ],
  accountant: [
    '/', '/home', '/finance', '/finance/ledger',
    '/finance/reports', '/finance/tax',
    '/finance/expenses', '/finance/refunds',
    '/finance/salary', '/orders', '/reports',
    '/settings', '/settings/notifications', '/combined',
  ],
  auditor: [
    '/', '/home', '/audit', '/audit/transactions',
    '/audit/refunds', '/audit/discounts',
    '/audit/staff-activity', '/audit/flags',
    '/finance', '/finance/ledger',
    '/orders', '/reports', '/inventory', '/inventory/movements',
    '/settings', '/settings/notifications', '/combined',
  ],
  brand_manager: [
    '/', '/home', '/brands', '/brands/[brandId]/menu',
    '/menu', '/outlets', '/reports',
    '/settings', '/settings/notifications',
  ],
};

);
      if (regex.test(path)) return true;
    }
  }
  return false;
}

export function getRoleNavGroups(roleKeys: string[]) {
  const groups: { label: string; items: { label: string; href: string }[] }[] = [];
  const push = (label: string, items: { label: string; href: string }[]) => {
    if (items.length) groups.push({ label, items });
  };

  if (roleKeys.some(r => ['owner','admin'].includes(r))) {
    push('Overview', [
      { label: 'Dashboard', href: '/home' },
      { label: 'Outlets', href: '/outlets' },
    ]);
    push('Operations', [
      { label: 'Orders', href: '/orders' },
      { label: 'Menu', href: '/menu' },
      { label: 'Staff', href: '/users' },
    ]);
    push('Finance', [
      { label: 'Finance', href: '/finance' },
      { label: 'Ledger', href: '/finance/ledger' },
      { label: 'Tax', href: '/finance/tax' },
    ]);
    push('Inventory', [
      { label: 'Inventory', href: '/inventory' },
      { label: 'Purchase Orders', href: '/inventory/purchase-orders' },
      { label: 'Recipes', href: '/recipes' },
    ]);
    push('Operations', [
      { label: 'Kitchen Monitor', href: '/kitchen-monitor' },
      { label: 'Rider Performance', href: '/rider-performance' },
    ]);
    push('Audit', [
      { label: 'Audit Logs', href: '/audit' },
      { label: 'Priority Flags', href: '/audit/flags' },
    ]);
    push('System', [
      { label: 'Settings', href: '/settings' },
      { label: 'Compliance', href: '/compliance' },
    ]);
  }

  if (roleKeys.some(r => ['outlet_manager','manager'].includes(r))) {
    push('Overview', [
      { label: 'Dashboard', href: '/home' },
      { label: 'Manager View', href: '/manager' },
    ]);
    push('Operations', [
      { label: 'Orders', href: '/orders' },
      { label: 'Approvals', href: '/approvals' },
      { label: 'Floor', href: '/floor' },
      { label: 'Kitchen Monitor', href: '/kitchen-monitor' },
      { label: 'Rider Performance', href: '/rider-performance' },
    ]);
    push('Inventory', [
      { label: 'Inventory', href: '/inventory' },
      { label: 'Stock Take', href: '/inventory/stock-take' },
    ]);
    push('Staff', [
      { label: 'Staff', href: '/staff' },
      { label: 'Shifts', href: '/staff/shifts' },
    ]);
    push('End of Day', [
      { label: 'EOD', href: '/eod' },
    ]);
    push('System', [
      { label: 'Settings', href: '/settings' },
    ]);
  }

  return groups;
}
