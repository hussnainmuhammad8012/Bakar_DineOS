import { z } from 'zod';

export const CreateExpenseSchema = z.object({
  outlet_id: z.string().uuid(),
  business_day_id: z.string().uuid(),
  category_id: z.string().uuid().optional(),
  description: z.string().min(1).max(500),
  amount_pkr: z.number().min(0),
  receipt_url: z.string().url().optional(),
  occurred_at: z.string().datetime().optional(),
});

export const UpdateExpenseSchema = CreateExpenseSchema.partial().omit({ outlet_id: true, business_day_id: true });

export const CreateExpenseCategorySchema = z.object({
  name: z.string().min(1).max(100),
});
