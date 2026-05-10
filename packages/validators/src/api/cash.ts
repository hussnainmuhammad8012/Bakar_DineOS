import { z } from "zod";

export const CashPayInSchema = z.object({
  register_id: z.string().uuid(),
  session_id: z.string().uuid(),
  amount_pkr: z.number().positive(),
  reason: z.string().min(1).max(500),
});

export const CashPayOutSchema = z.object({
  register_id: z.string().uuid(),
  session_id: z.string().uuid(),
  amount_pkr: z.number().positive(),
  reason: z.string().min(1).max(500),
  override_token: z.string().optional(),
});

export const CashFloatDropSchema = z.object({
  register_id: z.string().uuid(),
  session_id: z.string().uuid(),
  amount_pkr: z.number().positive(),
  reason: z.string().min(1).max(500),
  witnessed_by: z.string().uuid(),
});

export const CashNoSaleSchema = z.object({
  register_id: z.string().uuid(),
  session_id: z.string().uuid(),
  reason: z.string().max(500).optional(),
});

export const CashCloseSchema = z.object({
  register_id: z.string().uuid(),
  session_id: z.string().uuid(),
  counted_cash_pkr: z.number().nonnegative(),
  variance_reason: z.string().max(500).optional(),
});

export const EodGenerateSchema = z.object({
  business_day_id: z.string().uuid(),
  outlet_id: z.string().uuid(),
});

export const EodSignOffSchema = z.object({
  z_report_id: z.string().uuid(),
});

export const EodReopenSchema = z.object({
  business_day_id: z.string().uuid(),
  reason: z.string().min(1).max(500),
});

export const ReceiptReprintSchema = z.object({
  order_id: z.string(),
});

export type CashPayInInput = z.infer<typeof CashPayInSchema>;
export type CashPayOutInput = z.infer<typeof CashPayOutSchema>;
export type CashFloatDropInput = z.infer<typeof CashFloatDropSchema>;
export type CashNoSaleInput = z.infer<typeof CashNoSaleSchema>;
export type CashCloseInput = z.infer<typeof CashCloseSchema>;
export type EodGenerateInput = z.infer<typeof EodGenerateSchema>;
export type EodSignOffInput = z.infer<typeof EodSignOffSchema>;
export type EodReopenInput = z.infer<typeof EodReopenSchema>;
export type ReceiptReprintInput = z.infer<typeof ReceiptReprintSchema>;
