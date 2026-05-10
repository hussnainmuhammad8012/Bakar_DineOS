import { z } from "zod";

export const ElevationTokenIssueSchema = z.object({
  outlet_id: z.string().uuid(),
  terminal_id: z.string().uuid(),
  session_id: z.string().uuid(),
  scope: z.enum([
    "discount", "refund", "void", "cancel", "pay_in", "pay_out", "float_drop",
    "no_sale", "item_remove", "price_override", "day_reopen", "transfer_approve",
  ]),
  ttl_seconds: z.number().int().min(60).max(1800).optional().default(300),
  permission_key: z.string().min(1),
});

export const ElevationTokenConsumeSchema = z.object({
  token: z.string().min(1),
  action: z.string().min(1),
});

export type ElevationTokenIssueInput = z.infer<typeof ElevationTokenIssueSchema>;
export type ElevationTokenConsumeInput = z.infer<typeof ElevationTokenConsumeSchema>;
