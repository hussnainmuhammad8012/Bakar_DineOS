import { z } from "zod";

export const CancelOrderSchema = z.object({
  reason: z.string().min(1).max(500),
  override_token: z.string().optional(),
  elevation_token: z.string().optional(),
});

export type CancelOrderInput = z.infer<typeof CancelOrderSchema>;
