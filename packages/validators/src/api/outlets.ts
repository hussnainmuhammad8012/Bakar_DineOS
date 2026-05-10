import { z } from 'zod';

export const CreateOutletSchema = z.object({
  brand_id: z.string().uuid(),
  name: z.string().min(1),
  code: z.string().min(1),
  address_line1: z.string().min(1),
  address_line2: z.string().optional(),
  city: z.string().min(1),
  province: z.string().min(1),
  postal_code: z.string().optional(),
  phone: z.string().optional(),
  kitchen_routing: z.enum(['kds', 'printer', 'both']).default('printer'),
});

export const UpdateOutletSchema = CreateOutletSchema.partial();
