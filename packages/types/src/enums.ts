// ─── Enums matching PostgreSQL CREATE TYPE definitions ────────────────────────
// Keep in sync with packages/db/src/schema/*.ts pgEnum declarations.

export type OwnershipArch = 'A_single_owner' | 'B_partnership' | 'C_franchise';

export type SubscriptionBillingCycle = 'monthly' | 'quarterly' | 'yearly';

export type SubscriptionStatus = 'trial' | 'active' | 'past_due' | 'suspended' | 'cancelled';

export type ClientStatus = 'onboarding' | 'active' | 'suspended' | 'cancelled';

export type LicenseStatus = 'issued' | 'activated' | 'revoked' | 'expired';

export type DeviceKind = 'pos' | 'kds' | 'customer_display' | 'manager_tablet' | 'printer_bridge';

export type OutletStatus = 'active' | 'inactive' | 'suspended' | 'closed';

export type BusinessDayStatus = 'draft' | 'open' | 'closed' | 'locked';

export type OrderType = 'dine_in' | 'takeaway' | 'delivery' | 'advance' | 'catering' | 'hold' | 'return';

export type OrderStatus =
  | 'open'
  | 'sent_to_kitchen'
  | 'partially_ready'
  | 'ready'
  | 'served'
  | 'paid'
  | 'voided'
  | 'refunded'
  | 'hold'
  | 'cancelled';

export type PaymentMethod =
  | 'cash'
  | 'card'
  | 'jazzcash'
  | 'easypaisa'
  | 'sadapay'
  | 'raast'
  | 'due_tab'
  | 'corporate_account'
  | 'credit_note'
  | 'loyalty_points'
  | 'split';

export type KitchenTicketStatus = 'pending' | 'in_progress' | 'ready' | 'bumped' | 'recalled';

export type DeliveryStatus =
  | 'pending'
  | 'assigned'
  | 'accepted_by_rider'
  | 'picked_up'
  | 'en_route'
  | 'delivered'
  | 'failed'
  | 'cancelled';

export type ThirdPartyPlatform = 'own_fleet' | 'foodpanda' | 'careem' | 'cheetay' | 'other';

export type NotificationSeverity = 'info' | 'success' | 'warning' | 'danger' | 'critical';

export type NotificationChannel = 'in_app' | 'push' | 'whatsapp' | 'sms' | 'email';

export type ActorType = 'user' | 'device' | 'system' | 'superadmin' | 'third_party';

export type CashEntryKind =
  | 'opening_float'
  | 'order_payment'
  | 'refund'
  | 'expense'
  | 'petty_cash'
  | 'bank_deposit'
  | 'adjustment'
  | 'closing_count';

export type TicketStatus = 'open' | 'pending_client' | 'pending_support' | 'resolved' | 'closed';

export type TicketPriority = 'low' | 'normal' | 'high' | 'urgent';

export type SyncResolution = 'device_won' | 'server_won' | 'merged' | 'rejected';
