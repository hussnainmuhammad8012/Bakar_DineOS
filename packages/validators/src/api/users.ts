import { z } from "zod";

export const CreateUserSchema = z.object({
  full_name: z.string().min(1).max(255),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  pin: z
    .string()
    .length(4)
    .or(z.string().length(5))
    .or(z.string().length(6))
    .optional(),
  role_keys: z.array(z.string()).min(1),
  outlet_scope: z
    .union([z.literal("all"), z.array(z.string().uuid())])
    .default("all"),
  preferred_locale: z.enum(["en-PK", "ur-PK"]).default("en-PK"),
});

export const UpdateUserSchema = CreateUserSchema.partial().omit({ pin: true });

export const ResetPinSchema = z.object({
  new_pin: z
    .string()
    .length(4)
    .or(z.string().length(5))
    .or(z.string().length(6)),
  reason: z.string().max(500).optional(),
});

export const BlockUserSchema = z.object({
  reason: z.string().min(1).max(1000),
});

export const LoginRestrictionsSchema = z.object({
  restrictions: z.array(
    z.object({
      day_of_week: z.number().int().min(0).max(6),
      allowed_from_pkt: z.string().regex(/^\d{2}:\d{2}:\d{2}$/),
      allowed_to_pkt: z.string().regex(/^\d{2}:\d{2}:\d{2}$/),
      crosses_midnight: z.boolean().default(false),
    }),
  ),
});

export const PermissionOverrideSchema = z.object({
  permission_key: z.string().min(1),
  effect: z.enum(["grant", "revoke"]),
  reason: z.string().max(500).optional(),
});

export const UpdateRoleSchema = z.object({
  permission_keys: z.array(z.string()).optional(),
  is_enabled: z.boolean().optional(),
});

export const ShiftOverrideSchema = z.object({
  user_id: z.string().uuid(),
  manager_pin: z.string(),
  reason: z.string().min(1).max(1000),
  valid_minutes: z.number().int().min(1).max(480).default(60),
});

export const PinOverrideSchema = z.object({
  permission_key: z.string(),
  /**
   * B-009: The user_id of the manager who is approving the override.
   * Must be distinct from the requester (enforced at the route level).
   */
  manager_user_id: z.string().uuid(),
  manager_pin: z.string().regex(/^[0-9]{4,6}$/, "PIN must be 4–6 digits"),
  target_resource: z.object({ type: z.string(), id: z.string() }).optional(),
  reason: z.string().min(1).max(500),
});

export const UserQuerySchema = z.object({
  role_key: z.string().optional(),
  outlet_id: z.string().uuid().optional(),
  is_active: z.coerce.boolean().optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});
