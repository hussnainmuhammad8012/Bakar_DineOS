import { z } from "zod";

export const orderLockStateSchema = z.object({
  order_id: z.string(),
  outlet_id: z.string().uuid().optional(),
  locked: z.boolean(),
  lock_owner_user_id: z.string().uuid().nullable(),
  expires_at: z.string().datetime().nullable(),
});

export type OrderLockState = z.infer<typeof orderLockStateSchema>;
