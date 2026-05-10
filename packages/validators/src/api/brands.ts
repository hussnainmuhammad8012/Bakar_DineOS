import { z } from 'zod';

export const CreateBrandSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1),
  logo_url: z.string().url().optional().nullable(),
  is_active: z.boolean().default(true),
});

export const UpdateBrandSchema = CreateBrandSchema.partial();
