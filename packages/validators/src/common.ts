import { z } from 'zod';

// ─── Primitive helpers ────────────────────────────────────────────────────────────

/** UUID v4 */
export const uuidSchema = z.string().uuid();

/** ULID — 26-char Crockford base32 */
export const ulidSchema = z.string().length(26).regex(/^[0-9A-HJKMNP-TV-Z]{26}$/, 'Invalid ULID');

/** ISO 8601 datetime string */
export const isoDatetimeSchema = z.string().datetime({ offset: true });

/** ISO 8601 date string YYYY-MM-DD */
export const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format');

/** PKR money amount — non-negative, max 2 decimal places */
export const pkrAmountSchema = z
  .number()
  .nonnegative()
  .multipleOf(0.01)
  .max(99_999_999_999.99);

/** Percentage 0–100 with up to 2 decimal places */
export const percentageSchema = z.number().min(0).max(100).multipleOf(0.01);

/** Hybrid Logical Clock timestamp string */
export const hlcSchema = z.string().regex(
  /^\d+:\d+:[A-Za-z0-9]{1,8}$/,
  'Invalid HLC timestamp format',
);

/** Cursor-based pagination query params */
export const cursorPaginationSchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

/** Standard API error envelope */
export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.record(z.unknown()).optional(),
    request_id: z.string(),
  }),
});

/** X-Request-Id header */
export const requestIdSchema = z.string().uuid();

/** Locale */
export const localeSchema = z.enum(['en-PK', 'ur-PK']);

/** Ownership architecture */
export const ownershipArchSchema = z.enum(['A_single_owner', 'B_partnership', 'C_franchise']);

/** Order type */
export const orderTypeSchema = z.enum([
  'dine_in', 'takeaway', 'delivery', 'advance', 'catering', 'hold', 'return',
]);

/** Payment method */
export const paymentMethodSchema = z.enum([
  'cash', 'card', 'jazzcash', 'easypaisa', 'sadapay', 'raast',
  'due_tab', 'corporate_account', 'credit_note', 'loyalty_points', 'split',
]);

/** Platform pricing channel */
export const platformPricingSchema = z.enum([
  'restaurant', 'foodpanda', 'careem', 'cheetay', 'own_app',
]);

/** Third-party delivery platform */
export const thirdPartyPlatformSchema = z.enum([
  'own_fleet', 'foodpanda', 'careem', 'cheetay', 'other',
]);
