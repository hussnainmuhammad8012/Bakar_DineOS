/**
 * packages/tax-engine/src/types.ts
 *
 * Shared types for FBR/PRA/SRB/KPRA/BRA/ICT compliance adapters.
 * These mirror the fiscal_invoices schema (Part 10.2).
 *
 * Also contains the calculateOrder() input/output types (B-008).
 */

// ─── Authority codes ──────────────────────────────────────────────────────────
export type AuthorityCode = "FBR" | "PRA" | "SRB" | "KPRA" | "BRA" | "ICT";

// ─── Feature flags relevant to compliance ─────────────────────────────────────
export type ComplianceFlag =
  | "fbr_compliance"
  | "pra_compliance"
  | "srb_compliance"
  | "kpra_compliance"
  | "bra_compliance";

// ─── Province → authority mapping ─────────────────────────────────────────────
export const PROVINCE_AUTHORITY_MAP: Record<string, AuthorityCode[]> = {
  Punjab: ["FBR", "PRA"],
  Sindh: ["FBR", "SRB"],
  KPK: ["FBR", "KPRA"],
  Balochistan: ["FBR", "BRA"],
  Islamabad: ["FBR", "ICT"],
  "Azad Kashmir": ["FBR"],
  FATA: ["FBR"],
};

// ─── Authority credentials (from outlet_tax_authorities, decrypted at runtime) ─
export interface AuthorityCreds {
  authority_code: AuthorityCode;
  registration_number: string;
  api_key: string;
  api_secret?: string;
  use_sandbox: boolean;
  endpoint_override?: string;
}

// ─── Submit result ─────────────────────────────────────────────────────────────
export interface SubmitResult {
  authority_invoice_number: string;
  qr_payload?: string;
  qr_signature?: string;
  raw_response: unknown;
}

export interface CancelResult {
  ok: boolean;
  raw_response: unknown;
}
export interface RefundResult {
  ok: boolean;
  ref_no?: string;
  raw_response: unknown;
}

// ─── Order data the adapter needs ─────────────────────────────────────────────
export interface PaidOrderItem {
  menu_item_name: string;
  fbr_hs_code?: string; // default '2106.9090'
  qty: number;
  unit_price_pkr: number; // EXCLUDING tax
  line_discount_pkr: number;
  gst_pct: number; // e.g. 17
  service_charge_pkr: number;
}

export interface PaidOrder {
  id: string; // ULID
  plt_ref_no: string; // PLT-XXXXX
  created_at_pkt: string; // 'YYYY-MM-DD'
  outlet_province: string;
  seller_ntn: string;
  seller_strn?: string;
  seller_name: string;
  seller_address: string;
  items: PaidOrderItem[];
  total_pkr: number;
  total_tax_pkr: number;
  invoice_type: "Sale Invoice" | "Credit Note" | "Debit Note";
  buyer_ntn?: string;
  buyer_name?: string;
  buyer_address?: string;
  buyer_province?: string;
}

export interface TaxContext {
  authority_code: AuthorityCode;
  creds: AuthorityCreds;
}

// ─── QR payload ───────────────────────────────────────────────────────────────
export interface FbrQrData {
  ntn: string;
  invoice_no: string;
  invoice_date: string;
  total_amount: number;
  tax_amount: number;
}

// ─── calculateOrder input / output (B-008) ────────────────────────────────────

/** One modifier selected on an order item */
export interface OrderInputModifier {
  modifier_id: string; // UUID
  qty: number; // usually 1
  /** Client-provided price — used only as fraud-divergence hint, IGNORED for computation */
  unit_price_pkr?: number;
}

/** One line-item in the incoming order request */
export interface OrderInputItem {
  id: string; // ULID — echoed back in line_items
  menu_item_id: string; // UUID
  variant_id: string | null; // UUID or null
  qty: number; // positive integer
  /** Client-provided price — IGNORED for computation, logged if divergent */
  unit_price_pkr?: number;
  modifiers: OrderInputModifier[];
  special_instructions?: string | null;
}

/** Full input accepted by calculateOrder() */
export interface CalculateOrderInput {
  /** Line items */
  items: OrderInputItem[];
  /** e.g. 'dine_in' | 'takeaway' | 'delivery' | … */
  order_type: string;
  /** e.g. 'restaurant' | 'foodpanda' | 'careem' | … */
  platform_pricing: string;
  /** Optional discount — one of pct or pkr should be provided, not both */
  discount_pct?: number; // 0–100
  discount_pkr?: number; // fixed amount in PKR
}

/** Context required to resolve prices from the database */
export interface CalculateOrderContext {
  outlet_id: string; // UUID
  menu_version_id: string; // UUID
  tenant_id: string; // UUID
  /** A db query executor — anything with an `execute(sql)` method */
  db: {
    execute: (query: unknown) => Promise<{ rows: Record<string, unknown>[] }>;
  };
}

/** One resolved & priced line-item returned in the result */
export interface ComputedLineItem {
  /** Echoed from input */
  id: string;
  menu_item_id: string;
  variant_id: string | null;
  name: string;
  qty: number;
  /** Server-resolved unit price (PKR) */
  unit_price_pkr: number;
  /** Sum of all modifier prices for this line × qty (PKR) */
  modifiers_pkr: number;
  /** qty × unit_price_pkr + modifiers_pkr (PKR) */
  line_total_pkr: number;
  modifiers: ComputedModifier[];
}

export interface ComputedModifier {
  modifier_id: string;
  name: string;
  qty: number;
  unit_price_pkr: number;
}

/** Full output from calculateOrder() */
export interface CalculateOrderResult {
  subtotal_pkr: number;
  discount_pkr: number;
  gst_pct: number;
  gst_pkr: number;
  service_charge_pct: number;
  service_charge_pkr: number;
  total_pkr: number;
  line_items: ComputedLineItem[];
  /**
   * true when the requested discount exceeded the threshold in discount_rules
   * and a manager-PIN override token is required before the order can be saved.
   */
  requires_override: boolean;
}
