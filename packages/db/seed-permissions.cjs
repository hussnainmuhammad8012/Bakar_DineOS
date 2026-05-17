const { Client } = require('pg');

const PERMISSIONS = [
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
];

async function seed() {
  const client = new Client('postgres://pos:dev@localhost:5432/pos');
  await client.connect();

  try {
    console.log('🌱 Seeding permissions...');
    for (const p of PERMISSIONS) {
      await client.query(`
        INSERT INTO permissions (key, display_name, description, module, is_sensitive)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (key) DO UPDATE SET
          display_name = EXCLUDED.display_name,
          module = EXCLUDED.module,
          is_sensitive = EXCLUDED.is_sensitive
      `, [p.key, p.displayName, p.description || '', p.module, p.isSensitive]);
    }
    console.log('✅ Permissions seeded successfully');
  } catch (err) {
    console.error('❌ Error seeding permissions:', err);
  } finally {
    await client.end();
  }
}

seed();
