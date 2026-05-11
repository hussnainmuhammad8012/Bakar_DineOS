import { z } from 'zod';

export const CreateSectionSchema = z.object({
  outlet_id: z.string().uuid(),
  name: z.string().min(1).max(100),
  color_hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  sort_order: z.number().int().min(0).default(0),
});

export const UpdateSectionSchema = CreateSectionSchema.partial().omit({ outlet_id: true });

export const CreateTableSchema = z.object({
  section_id: z.string().uuid(),
  name: z.string().min(1).max(50),
  capacity: z.number().int().min(1).max(50).default(4),
  pos_x: z.number().optional(),
  pos_y: z.number().optional(),
  shape: z.enum(['rectangle', 'round', 'square', 'booth']).default('rectangle'),
});

export const UpdateTableSchema = CreateTableSchema.partial().omit({ section_id: true });

export const UpdateTableStatusSchema = z.object({
  status: z.enum(['available', 'occupied', 'reserved', 'cleaning', 'blocked']),
});
