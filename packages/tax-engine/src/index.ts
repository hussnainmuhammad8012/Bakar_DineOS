/**
 * packages/tax-engine/src/index.ts
 *
 * Public API of @pos/tax-engine.
 */
export type { TaxAuthorityAdapter } from "./adapter.ts";
export type {
  AuthorityCode,
  ComplianceFlag,
  AuthorityCreds,
  PaidOrder,
  PaidOrderItem,
  TaxContext,
  SubmitResult,
  CancelResult,
  RefundResult,
  FbrQrData,
  // B-008 — calculateOrder types
  CalculateOrderInput,
  CalculateOrderContext,
  CalculateOrderResult,
  ComputedLineItem,
  ComputedModifier,
  OrderInputItem,
  OrderInputModifier,
} from "./types.ts";
export { PROVINCE_AUTHORITY_MAP } from "./types.ts";
export { buildFbrPayload } from "./fbr/payload-builder.ts";
export type { FbrInvoicePayload } from "./fbr/payload-builder.ts";
export {
  buildFbrQrPayload,
  buildOfflineFallbackQr,
} from "./fbr/qr-generator.ts";
export { FbrAdapter } from "./fbr/adapter.ts";
export {
  PraAdapter,
  SrbAdapter,
  KpraAdapter,
  BraAdapter,
  IctAdapter,
} from "./provincial/adapter.ts";
export { resolveAdapters, isComplianceEnabled } from "./registry.ts";
// B-008 — anti-fraud server-side order total recomputation
export { calculateOrder } from "./calculate.ts";
