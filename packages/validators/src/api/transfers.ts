import { z } from "zod";

export const CreateTransferSchema = z.object({
  from_outlet_id: z.string().uuid(),
  to_outlet_id: z.string().uuid(),
  items: z.array(
    z.object({
      inventory_item_id: z.string().uuid(),
      dispatched_qty: z.number().positive(),
    }),
  ).min(1),
});

export const DispatchTransferSchema = z.object({
  transfer_id: z.string().uuid(),
});

export const ReceiveTransferSchema = z.object({
  transfer_id: z.string().uuid(),
  received_lines: z.array(
    z.object({
      line_id: z.string().uuid(),
      received_qty: z.number().nonnegative(),
    }),
  ).min(1),
});

export const ResolveDiscrepancySchema = z.object({
  transfer_id: z.string().uuid(),
  line_id: z.string().uuid(),
  resolution_reason: z.string().min(1).max(500),
});

export type CreateTransferInput = z.infer<typeof CreateTransferSchema>;
export type DispatchTransferInput = z.infer<typeof DispatchTransferSchema>;
export type ReceiveTransferInput = z.infer<typeof ReceiveTransferSchema>;
export type ResolveDiscrepancyInput = z.infer<typeof ResolveDiscrepancySchema>;
