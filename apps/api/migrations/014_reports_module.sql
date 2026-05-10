-- apps/api/migrations/014_reports_module.sql
-- Part 14 — Saved & Scheduled Reports

CREATE TABLE saved_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  report_key TEXT NOT NULL,
  display_name TEXT NOT NULL,
  filters JSONB NOT NULL,
  is_shared_with_role TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE scheduled_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  saved_report_id UUID REFERENCES saved_reports(id) ON DELETE CASCADE,
  cron_expression TEXT NOT NULL,                  -- in PKT
  format TEXT NOT NULL CHECK (format IN ('csv','pdf','json')),
  recipients_email TEXT[] NOT NULL DEFAULT '{}',
  recipients_whatsapp TEXT[] NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT true,
  next_run_at TIMESTAMPTZ,
  last_run_at TIMESTAMPTZ,
  last_run_ok BOOLEAN,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE report_delivery_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  scheduled_report_id UUID NOT NULL REFERENCES scheduled_reports(id) ON DELETE CASCADE,
  ran_at TIMESTAMPTZ NOT NULL,
  duration_ms INT,
  rows_returned INT,
  output_url TEXT,                                -- R2 signed URL
  channels_sent JSONB NOT NULL,
  ok BOOLEAN NOT NULL,
  error TEXT
);

-- Materialized View for performance on daily dashboards and high-level reports
CREATE MATERIALIZED VIEW mv_daily_outlet_kpis AS
SELECT
  bd.tenant_id,
  bd.outlet_id,
  bd.business_date,
  count(o.id) FILTER (WHERE o.status NOT IN ('cancelled','voided')) AS orders_count,
  coalesce(sum(o.subtotal_pkr - o.discount_pkr) FILTER (WHERE o.status NOT IN ('cancelled','voided')), 0) AS net_sales_pkr,
  coalesce(sum(o.total_pkr) FILTER (WHERE o.status NOT IN ('cancelled','voided')), 0) AS total_sales_pkr
FROM business_days bd
LEFT JOIN orders o ON o.business_day_id = bd.id
GROUP BY bd.tenant_id, bd.outlet_id, bd.business_date;

CREATE UNIQUE INDEX idx_mv_daily_kpis_unique ON mv_daily_outlet_kpis(tenant_id, outlet_id, business_date);

-- Note: The refresh of this MV will be handled by a daily cron job (03:00 PKT).
