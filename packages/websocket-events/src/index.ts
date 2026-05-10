/**
 * @pos/websocket-events
 *
 * Part 16 — Shared Event Envelope & Zod Schemas
 */
import { z } from 'zod';
export * from "./order-lock.ts";

export const wsEventEnvelopeSchema = z.object({
  id: z.string().uuid(),
  type: z.string(),
  emitted_at: z.string().datetime(),
  version: z.literal(1),
  tenant_id: z.string().uuid(),
  outlet_id: z.string().uuid().optional(),
  payload: z.any(),
});

export type WsEventEnvelope<T = any> = z.infer<typeof wsEventEnvelopeSchema> & { payload: T };

// Core Events

// 1. Order Sync
export const evtOrderCreatedSchema = z.object({
  order_id: z.string().uuid(),
  status: z.string(),
});
export type EvtOrderCreated = z.infer<typeof evtOrderCreatedSchema>;

export const evtOrderStatusChangedSchema = z.object({
  order_id: z.string().uuid(),
  old_status: z.string(),
  new_status: z.string(),
});
export type EvtOrderStatusChanged = z.infer<typeof evtOrderStatusChangedSchema>;

// 2. KDS (Kitchen Display System)
export const evtKdsItemUpdatedSchema = z.object({
  order_item_id: z.string().uuid(),
  status: z.enum(['pending', 'preparing', 'ready', 'served']),
});
export type EvtKdsItemUpdated = z.infer<typeof evtKdsItemUpdatedSchema>;

// 3. System Commands (e.g., Cash Drawer Kick)
export const evtDrawerKickSchema = z.object({
  device_id: z.string().uuid(),
  authorized_by_user_id: z.string().uuid(),
});
export type EvtDrawerKick = z.infer<typeof evtDrawerKickSchema>;

// 4. Fraud / Security
export const evtFraudAlertSchema = z.object({
  severity: z.enum(['low', 'medium', 'high', 'critical']),
  message: z.string(),
  event_details: z.any(),
});
export type EvtFraudAlert = z.infer<typeof evtFraudAlertSchema>;

// 5. Menu Version Management (D-003)
export const evtMenuPublishedSchema = z.object({
  brand_id: z.string().uuid(),
  version_id: z.string().uuid(),
  version_number: z.number().int(),
  label: z.string(),
  snapshot_hash: z.string(),
});
export type EvtMenuPublished = z.infer<typeof evtMenuPublishedSchema>;

export const evtMenuVersionAvailableSchema = z.object({
  version_id: z.string().uuid(),
  version_number: z.number().int(),
  label: z.string(),
  brand_id: z.string().uuid(),
});
export type EvtMenuVersionAvailable = z.infer<typeof evtMenuVersionAvailableSchema>;

export const evtMenuUpdatedSchema = z.object({
  version_id: z.string().uuid(),
  version_number: z.number().int(),
  label: z.string(),
  orphaned_overrides_count: z.number().int(),
});
export type EvtMenuUpdated = z.infer<typeof evtMenuUpdatedSchema>;

export const evtMenuOverrideUpdatedSchema = z.object({
  override_id: z.string().uuid(),
  menu_item_id: z.string().uuid(),
  variant_id: z.string().uuid().optional(),
});
export type EvtMenuOverrideUpdated = z.infer<typeof evtMenuOverrideUpdatedSchema>;

export const evtMenuOverrideDeletedSchema = z.object({
  override_id: z.string().uuid(),
  menu_item_id: z.string().uuid(),
  variant_id: z.string().uuid().optional(),
});
export type EvtMenuOverrideDeleted = z.infer<typeof evtMenuOverrideDeletedSchema>;
