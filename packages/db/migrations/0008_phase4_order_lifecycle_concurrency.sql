-- Phase 4 (TRANSFORMATION_PLAN): order lifecycle + optimistic concurrency

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE refunds
  ADD COLUMN IF NOT EXISTS refund_method text,
  ADD COLUMN IF NOT EXISTS is_cross_tender boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS override_token_1_jti uuid,
  ADD COLUMN IF NOT EXISTS override_token_2_jti uuid;

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS cancel_reason text,
  ADD COLUMN IF NOT EXISTS cancelled_by uuid,
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;
