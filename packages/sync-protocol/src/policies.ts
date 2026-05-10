/**
 * @pos/sync-protocol/policies.ts
 * Per-table conflict resolution policies as specified in Part 5.3 & 5.4.
 *
 * Each table has a registered ConflictPolicy:
 *   - 'device_wins'   — insert always; updates merge per-field with HLC max.
 *   - 'server_wins'   — server value always wins; device updates discarded.
 *   - 'last_write_wins' — whichever has the higher HLC wins.
 *   - 'delta_sum'     — used for stock: deltas are summed, not overwritten.
 *   - 'append_only'   — inserts are always accepted; no update/delete conflicts possible.
 */

export type ConflictStrategy =
  | 'device_wins'
  | 'server_wins'
  | 'last_write_wins'
  | 'delta_sum'
  | 'append_only';

export interface ConflictPolicy {
  strategy: ConflictStrategy;
  /** Specific fields to merge individually (for device_wins update strategy) */
  mergeFields?: string[];
  /** Fields that represent numeric deltas (for delta_sum strategy) */
  deltaFields?: string[];
}

/**
 * Table → ConflictPolicy map.
 * Covers every sync-relevant table per the matrix in Part 5.3.
 */
export const TABLE_CONFLICT_POLICIES: Record<string, ConflictPolicy> = {
  // ── Orders (created on device, device authoritative) ──────────────────────
  orders: { strategy: 'device_wins', mergeFields: ['status', 'updated_at'] },
  order_items: { strategy: 'device_wins' },
  order_item_modifiers: { strategy: 'device_wins' },
  order_status_history: { strategy: 'append_only' },
  order_discounts: { strategy: 'device_wins' },
  hold_orders: { strategy: 'device_wins' },

  // ── Payments (device authoritative) ───────────────────────────────────────
  payments: { strategy: 'device_wins' },
  cash_drawer_sessions: { strategy: 'device_wins' },
  cash_drawer_events: { strategy: 'append_only' },

  // ── Kitchen ───────────────────────────────────────────────────────────────
  kitchen_tickets: { strategy: 'device_wins', mergeFields: ['status', 'started_at', 'completed_at'] },
  kitchen_ticket_items: { strategy: 'device_wins' },

  // ── Voids, refunds ────────────────────────────────────────────────────────
  voids: { strategy: 'device_wins' },
  refunds: { strategy: 'device_wins' },
  sale_returns: { strategy: 'device_wins' },

  // ── Real-time state (last-write-wins by HLC) ──────────────────────────────
  floor_tables: { strategy: 'last_write_wins' },
  item_availability_toggles: { strategy: 'last_write_wins' },

  // ── Shift / attendance (device creates, server merges) ────────────────────
  user_shift_sessions: { strategy: 'device_wins', mergeFields: ['ended_at', 'break_minutes'] },
  staff_attendance: { strategy: 'device_wins' },

  // ── Business day (server wins, but close info merged) ─────────────────────
  business_days: { strategy: 'server_wins' },
  daily_cash_books: { strategy: 'server_wins' },
  cash_book_entries: { strategy: 'device_wins' },

  // ── Configuration (server always authoritative) ───────────────────────────
  menu_items: { strategy: 'server_wins' },
  menu_categories: { strategy: 'server_wins' },
  menu_departments: { strategy: 'server_wins' },
  item_variants: { strategy: 'server_wins' },
  modifier_groups: { strategy: 'server_wins' },
  modifiers: { strategy: 'server_wins' },
  combo_meals: { strategy: 'server_wins' },
  combo_items: { strategy: 'server_wins' },
  pricing_schedules: { strategy: 'server_wins' },
  product_platform_prices: { strategy: 'server_wins' },
  outlet_menu_overrides: { strategy: 'server_wins' },
  discount_rules: { strategy: 'server_wins' },

  // ── Users & permissions (server authoritative) ────────────────────────────
  users: { strategy: 'server_wins' },
  user_role_assignments: { strategy: 'server_wins' },
  user_permission_overrides: { strategy: 'server_wins' },
  user_login_restrictions: { strategy: 'server_wins' },
  role_permission_sets: { strategy: 'server_wins' },

  // ── Outlets, registers (server authoritative) ─────────────────────────────
  outlets: { strategy: 'server_wins' },
  registers: { strategy: 'server_wins' },
  table_sections: { strategy: 'server_wins' },

  // ── Inventory (delta-based, never overwrite stock value) ──────────────────
  inventory_items: { strategy: 'delta_sum', deltaFields: ['current_stock'] },
  inventory_batches: { strategy: 'device_wins' },
  inventory_movements: { strategy: 'append_only' },
  stock_adjustments: { strategy: 'append_only' },
  waste_logs: { strategy: 'append_only' },
  stock_issues: { strategy: 'device_wins' },
  stock_issue_items: { strategy: 'device_wins' },

  // ── Customers (last-write-wins, low conflict risk) ────────────────────────
  customers: { strategy: 'last_write_wins' },
  loyalty_transactions: { strategy: 'append_only' },

  // ── Audit logs (append-only, no conflicts possible) ───────────────────────
  audit_logs: { strategy: 'append_only' },
  pin_override_logs: { strategy: 'append_only' },
  blocked_users_log: { strategy: 'append_only' },

  // ── Feature flags, settings (server wins) ────────────────────────────────
  client_settings: { strategy: 'server_wins' },
  feature_flags: { strategy: 'server_wins' },
  client_feature_overrides: { strategy: 'server_wins' },
};

/**
 * Look up the conflict policy for a table.
 * Falls back to 'server_wins' for unknown tables (safe default).
 */
export function getPolicyForTable(tableName: string): ConflictPolicy {
  return TABLE_CONFLICT_POLICIES[tableName] ?? { strategy: 'server_wins' };
}
