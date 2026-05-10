/**
 * Seed: permissions table — plan Part 4.4
 *
 * These are the system-defined permission keys that the RBAC engine evaluates.
 * Every tenant's role_permission_sets reference these keys.
 *
 * Run: `npx tsx packages/db/src/seeds/permissions.ts`
 */

export const PERMISSIONS = [
  // ── Orders ─────────────────────────────────────────────────────────────
  { key: 'order:create',             displayName: 'Create Order',               module: 'orders', isSensitive: false },
  { key: 'order:view',              displayName: 'View Orders',                module: 'orders', isSensitive: false },
  { key: 'order:update',            displayName: 'Update Order',               module: 'orders', isSensitive: false },
  { key: 'order:void',              displayName: 'Void Order',                 module: 'orders', isSensitive: true },
  { key: 'order:refund',            displayName: 'Process Refund',             module: 'orders', isSensitive: true },
  { key: 'order:hold',              displayName: 'Hold/Release Order',         module: 'orders', isSensitive: false },
  { key: 'order:discount',          displayName: 'Apply Discount',             module: 'orders', isSensitive: true },
  { key: 'order:transfer_table',    displayName: 'Transfer Table',             module: 'orders', isSensitive: false },
  { key: 'order:change_waiter',     displayName: 'Change Waiter',              module: 'orders', isSensitive: false },
  { key: 'order:print_receipt',     displayName: 'Print Receipt',              module: 'orders', isSensitive: false },
  { key: 'order:print_kitchen',     displayName: 'Print Kitchen Ticket',       module: 'orders', isSensitive: false },
  { key: 'order:return',            displayName: 'Process Return',             module: 'orders', isSensitive: true },

  // ── Menu ───────────────────────────────────────────────────────────────
  { key: 'menu:view',               displayName: 'View Menu',                  module: 'menu', isSensitive: false },
  { key: 'menu:edit',               displayName: 'Edit Menu',                  module: 'menu', isSensitive: false },
  { key: 'menu:delete',             displayName: 'Delete Menu Item',           module: 'menu', isSensitive: true },
  { key: 'menu:availability_toggle',displayName: '86 Item Toggle',             module: 'menu', isSensitive: false },
  { key: 'menu:push_to_branches',   displayName: 'Push Menu to Branches',      module: 'menu', isSensitive: false },
  { key: 'menu:pricing',            displayName: 'Manage Pricing',             module: 'menu', isSensitive: false },

  // ── Payments ───────────────────────────────────────────────────────────
  { key: 'payment:collect',         displayName: 'Collect Payment',            module: 'payments', isSensitive: false },
  { key: 'payment:void',            displayName: 'Void Payment',               module: 'payments', isSensitive: true },
  { key: 'payment:due_settle',      displayName: 'Settle Due Orders',          module: 'payments', isSensitive: false },

  // ── Cash Management ───────────────────────────────────────────────────
  { key: 'cash:drawer_open',        displayName: 'Open Cash Drawer',           module: 'cash', isSensitive: false },
  { key: 'cash:drawer_close',       displayName: 'Close Cash Drawer',          module: 'cash', isSensitive: false },
  { key: 'cash:pay_in',             displayName: 'Cash Pay-In',                module: 'cash', isSensitive: false },
  { key: 'cash:pay_out',            displayName: 'Cash Pay-Out',               module: 'cash', isSensitive: true },
  { key: 'cash:bank_deposit',       displayName: 'Record Bank Deposit',        module: 'cash', isSensitive: false },
  { key: 'cash:petty_cash',         displayName: 'Manage Petty Cash',          module: 'cash', isSensitive: true },

  // ── Inventory ──────────────────────────────────────────────────────────
  { key: 'inventory:view',          displayName: 'View Inventory',             module: 'inventory', isSensitive: false },
  { key: 'inventory:adjust',        displayName: 'Adjust Stock',               module: 'inventory', isSensitive: true },
  { key: 'inventory:purchase_order',displayName: 'Manage Purchase Orders',     module: 'inventory', isSensitive: false },
  { key: 'inventory:receive',       displayName: 'Receive Stock',              module: 'inventory', isSensitive: false },
  { key: 'inventory:waste_log',     displayName: 'Log Waste',                  module: 'inventory', isSensitive: false },
  { key: 'inventory:recipe',        displayName: 'Manage Recipes',             module: 'inventory', isSensitive: false },

  // ── Reports ────────────────────────────────────────────────────────────
  { key: 'reports:view:sales',      displayName: 'View Sales Reports',         module: 'reports', isSensitive: false },
  { key: 'reports:view:financial',  displayName: 'View Financial Reports',     module: 'reports', isSensitive: false },
  { key: 'reports:view:inventory',  displayName: 'View Inventory Reports',     module: 'reports', isSensitive: false },
  { key: 'reports:view:staff',      displayName: 'View Staff Reports',         module: 'reports', isSensitive: false },
  { key: 'reports:export',          displayName: 'Export Reports',             module: 'reports', isSensitive: false },
  { key: 'reports:schedule',        displayName: 'Schedule Reports',           module: 'reports', isSensitive: false },

  // ── Users ──────────────────────────────────────────────────────────────
  { key: 'user:create',             displayName: 'Create User',                module: 'users', isSensitive: true },
  { key: 'user:edit',               displayName: 'Edit User',                  module: 'users', isSensitive: false },
  { key: 'user:block',              displayName: 'Block/Unblock User',         module: 'users', isSensitive: true },
  { key: 'user:delete',             displayName: 'Delete User',                module: 'users', isSensitive: true },
  { key: 'user:reset_pin',          displayName: 'Reset PIN',                  module: 'users', isSensitive: true },
  { key: 'user:reset_password',     displayName: 'Reset Password',             module: 'users', isSensitive: true },
  { key: 'user:manage_roles',       displayName: 'Manage Roles',               module: 'users', isSensitive: true },
  { key: 'user:manage_restrictions',displayName: 'Manage Login Restrictions',  module: 'users', isSensitive: false },

  // ── Settings ───────────────────────────────────────────────────────────
  { key: 'settings:view',           displayName: 'View Settings',              module: 'settings', isSensitive: false },
  { key: 'settings:edit',           displayName: 'Edit Settings',              module: 'settings', isSensitive: true },
  { key: 'settings:feature_flags',  displayName: 'Manage Feature Flags',       module: 'settings', isSensitive: true },
  { key: 'settings:outlets',        displayName: 'Manage Outlets',             module: 'settings', isSensitive: true },
  { key: 'settings:brands',         displayName: 'Manage Brands',              module: 'settings', isSensitive: false },

  // ── Business Day ───────────────────────────────────────────────────────
  { key: 'business_day:open',       displayName: 'Open Business Day',          module: 'business_day', isSensitive: false },
  { key: 'business_day:close',      displayName: 'Close Business Day',         module: 'business_day', isSensitive: true },

  // ── Kitchen ────────────────────────────────────────────────────────────
  { key: 'kitchen:view_tickets',    displayName: 'View Kitchen Tickets',       module: 'kitchen', isSensitive: false },
  { key: 'kitchen:bump',            displayName: 'Bump Kitchen Ticket',        module: 'kitchen', isSensitive: false },
  { key: 'kitchen:recall',          displayName: 'Recall Kitchen Ticket',      module: 'kitchen', isSensitive: false },
  { key: 'kitchen:manage_stations', displayName: 'Manage Kitchen Stations',    module: 'kitchen', isSensitive: false },

  // ── Delivery ───────────────────────────────────────────────────────────
  { key: 'delivery:dispatch',       displayName: 'Dispatch Orders',            module: 'delivery', isSensitive: false },
  { key: 'delivery:manage_riders',  displayName: 'Manage Riders',              module: 'delivery', isSensitive: false },
  { key: 'delivery:cod_reconcile',  displayName: 'COD Reconciliation',         module: 'delivery', isSensitive: false },

  // ── Compliance ─────────────────────────────────────────────────────────
  { key: 'compliance:view',         displayName: 'View Compliance Dashboard',  module: 'compliance', isSensitive: false },
  { key: 'compliance:manage',       displayName: 'Manage FBR/PRA Settings',    module: 'compliance', isSensitive: true },
  { key: 'compliance:audit_export', displayName: 'Export Audit Logs',          module: 'compliance', isSensitive: true },

  // ── Audit / investigations ─────────────────────────────────────────────
  { key: 'audit:flag:write',      displayName: 'Write Auditor Flags',         module: 'audit', isSensitive: true },
] as const;

export const FEATURE_FLAGS = [
  { key: 'fbr_compliance',         displayName: 'FBR Compliance',              description: 'Enable FBR fiscal invoice submission',               category: 'compliance',  defaultEnabled: false },
  { key: 'pra_compliance',         displayName: 'PRA Compliance',              description: 'Enable PRA provincial tax compliance',               category: 'compliance',  defaultEnabled: false },
  { key: 'loyalty_program',        displayName: 'Loyalty Program',             description: 'Customer loyalty points, tiers, and rewards',        category: 'loyalty',     defaultEnabled: false },
  { key: 'reviews',                displayName: 'Customer Reviews',            description: 'Post-order review forms and feedback',               category: 'loyalty',     defaultEnabled: false },
  { key: 'foodpanda_integration',  displayName: 'Foodpanda Integration',       description: 'Receive orders from Foodpanda',                     category: 'delivery',    defaultEnabled: false },
  { key: 'careem_integration',     displayName: 'Careem Integration',          description: 'Receive orders from Careem',                        category: 'delivery',    defaultEnabled: false },
  { key: 'cheetay_integration',    displayName: 'Cheetay Integration',         description: 'Receive orders from Cheetay',                       category: 'delivery',    defaultEnabled: false },
  { key: 'whatsapp_notifications', displayName: 'WhatsApp Notifications',      description: 'Send WhatsApp alerts to owners and customers',      category: 'notifications', defaultEnabled: false },
  { key: 'delivery',               displayName: 'Delivery Module',             description: 'Own-fleet delivery, zones, riders, dispatch',        category: 'delivery',    defaultEnabled: false },
  { key: 'inventory',              displayName: 'Inventory Module',            description: 'Full inventory, recipes, purchase orders',           category: 'inventory',   defaultEnabled: true },
  { key: 'kitchen',                displayName: 'Kitchen Module',              description: 'KDS, kitchen tickets, stations, prep tracking',      category: 'kitchen',     defaultEnabled: true },
  { key: 'menu',                   displayName: 'Menu Management',             description: 'Categories, items, variants, modifiers, combos',     category: 'menu',        defaultEnabled: true },
  { key: 'partner_profit_reports', displayName: 'Partner Profit Reports',      description: 'Revenue/profit split reports for partnerships',      category: 'reports',     defaultEnabled: false },
  { key: 'franchise_royalty',      displayName: 'Franchise Royalty',            description: 'Franchise royalty invoicing and tracking',           category: 'reports',     defaultEnabled: false },
  { key: 'hq_menu_push',          displayName: 'HQ Menu Push',                description: 'Push menu from HQ to franchisee outlets',            category: 'menu',        defaultEnabled: false },
  { key: 'multi_outlet_consolidated_reports', displayName: 'Multi-Outlet Reports', description: 'Consolidated reports across outlets',            category: 'reports',     defaultEnabled: true },
  { key: 'jazzcash',              displayName: 'JazzCash Payments',            description: 'Accept JazzCash mobile wallet payments',             category: 'payments',    defaultEnabled: false },
  { key: 'easypaisa',             displayName: 'Easypaisa Payments',           description: 'Accept Easypaisa mobile wallet payments',            category: 'payments',    defaultEnabled: false },
  { key: 'sadapay',               displayName: 'SadaPay Payments',             description: 'Accept SadaPay digital wallet payments',             category: 'payments',    defaultEnabled: false },
  { key: 'raast',                  displayName: 'Raast Payments',              description: 'Accept Raast instant payments',                     category: 'payments',    defaultEnabled: false },
] as const;
