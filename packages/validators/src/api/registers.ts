import { z } from 'zod';

export const CreateRegisterSchema = z.object({
  outlet_id: z.string().uuid(),
  name: z.string().min(1),
  starting_bill_number: z.number().int().min(1).default(1),
});

export const UpdateRegisterSchema = CreateRegisterSchema.partial();
