import { z } from 'zod';

export const createClientSchema = z.object({
  body: z.object({
    legalName: z.string().min(1).max(255),
    contactEmail: z.string().email(),
    contactPhone: z.string().optional(),
    ntn: z.string().optional(),
    strn: z.string().optional(),
    architecture: z.enum(['A', 'B', 'C']), // A = single owner, B = partnership, C = franchise
    subscriptionPlanId: z.string().uuid(),
    branchCount: z.number().int().min(1).default(1),
    province: z.string().optional(),
    defaultTaxAuthorityId: z.string().uuid().optional(),
  }),
});

export type CreateClientInput = z.infer<typeof createClientSchema>['body'];
