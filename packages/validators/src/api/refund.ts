import { z } from "zod";

export const RefundOrderSchema = z.object({
  amount_pkr: z.number().positive(),
  reason: z.string().min(1).max(500),
  refund_method: z.enum([
    "cash",
    "card",
    "jazzcash",
    "easypaisa",
    "sadapay",
    "raast",
    "credit_note",
    "loyalty_points",
    "split",
  ]),
  override_tokens: z.array(z.string()).max(2).optional().default([]),
});

export type RefundOrderInput = z.infer<typeof RefundOrderSchema>;
