/**
 * packages/delivery/src/types.ts
 *
 * Shared types for the delivery domain (Part 12).
 * All 3rd-party integrations share these contracts.
 */

export type DeliveryStatus =
  | 'pending' | 'assigned' | 'accepted_by_rider'
  | 'picked_up' | 'en_route' | 'delivered'
  | 'failed' | 'cancelled';

export type ThirdPartyPlatform = 'own_fleet' | 'foodpanda' | 'careem' | 'cheetay' | 'other';

// ─── Feature flag keys ─────────────────────────────────────────────────────────
export const DELIVERY_FLAGS = {
  master:    'delivery',
  own_fleet: 'own_fleet',
  foodpanda: 'foodpanda',
  careem:    'careem',
  cheetay:   'cheetay',
} as const;

// ─── Platform config (decrypted at runtime) ────────────────────────────────────
export interface PlatformConfig {
  id:                   string;
  tenant_id:            string;
  outlet_id:            string;
  platform:             ThirdPartyPlatform;
  external_outlet_id:   string;
  is_enabled:           boolean;
  auto_accept:          boolean;
  default_prep_minutes: number;
  commission_pct:       number | null;
  api_key:              string;   // decrypted
  api_secret?:          string;   // decrypted
  webhook_secret:       string;   // decrypted
}

// ─── Inbound order from 3rd-party platform ────────────────────────────────────
export interface ThirdPartyOrderItem {
  external_item_id:    string;
  external_variant_id: string | null;
  qty:                 number;
  unit_price:          number;
  name:                string;
}

export interface ThirdPartyOrder {
  external_order_id:  string;
  external_ref_no:    string;
  external_outlet_id: string;
  customer_name:      string;
  customer_phone:     string;
  delivery_address:   string;
  geo_lat?:           number;
  geo_lng?:           number;
  items:              ThirdPartyOrderItem[];
  total:              number;
  cod_amount:         number;
  commission_pct?:    number;
  occurred_at:        string;  // ISO8601
}

export type ThirdPartyEventType =
  | 'order.created' | 'order.cancelled'
  | 'order.updated' | 'order.completed';

export interface ThirdPartyWebhookPayload {
  event:      ThirdPartyEventType;
  order:      ThirdPartyOrder;
  occurred_at: string;
}

// ─── Outbound status callback ─────────────────────────────────────────────────
export type OutboundEvent = 'accept' | 'ready' | 'picked_up' | 'cancel';

export interface OutboundCallbackJob {
  delivery_id:    string;
  tenant_id:      string;
  outlet_id:      string;
  platform:       ThirdPartyPlatform;
  event:          OutboundEvent;
  external_order_id: string;
  cancel_reason?: string;
}

// ─── COD reconciliation ────────────────────────────────────────────────────────
export interface CodReconcileInput {
  rider_id:         string;
  business_day_id:  string;
  counted_cash_pkr: number;
  variance_reason?: string;
  reconciled_by:    string; // user UUID (dispatcher/manager)
}
