-- apps/api/migrations/017_notifications_system.sql
-- Part 17 — Notification System Schema

CREATE TYPE notification_severity AS ENUM ('info','success','warning','danger','critical');
CREATE TYPE notification_channel AS ENUM ('in_app','push','whatsapp','sms','email');

CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  outlet_id UUID REFERENCES outlets(id) ON DELETE CASCADE,
  recipient_user_id UUID REFERENCES users(id) ON DELETE CASCADE, -- nullable for role-broadcast
  recipient_role_key TEXT,
  event_key TEXT NOT NULL,
  severity notification_severity NOT NULL,
  title_en TEXT NOT NULL,
  title_ur TEXT,
  body_en TEXT NOT NULL,
  body_ur TEXT,
  action_url TEXT,
  resource_type TEXT,
  resource_id TEXT,
  data JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at TIMESTAMPTZ,
  archived_at TIMESTAMPTZ
);

CREATE INDEX idx_notif_user_unread ON notifications(recipient_user_id, created_at DESC) WHERE read_at IS NULL;
CREATE INDEX idx_notif_tenant_event ON notifications(tenant_id, event_key, created_at DESC);

CREATE TABLE notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  default_channels notification_channel[] NOT NULL DEFAULT ARRAY['in_app','push']::notification_channel[],
  per_event JSONB NOT NULL DEFAULT '{}',
  quiet_hours_start_pkt TIME,
  quiet_hours_end_pkt TIME,
  push_token TEXT,
  push_token_platform TEXT CHECK (push_token_platform IN ('ios','android')),
  push_token_updated_at TIMESTAMPTZ,
  whatsapp_number TEXT,
  sms_number TEXT,
  email TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE notification_dispatch_logs (
  id BIGSERIAL PRIMARY KEY,
  notification_id UUID NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
  channel notification_channel NOT NULL,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  delivered_at TIMESTAMPTZ,
  provider_message_id TEXT,
  ok BOOLEAN NOT NULL,
  error TEXT,
  cost_pkr NUMERIC(10,4)
);

CREATE TABLE whatsapp_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES clients(id) ON DELETE CASCADE, -- NULL = platform-default
  template_key TEXT NOT NULL,
  language TEXT NOT NULL,
  meta_template_name TEXT NOT NULL,
  meta_template_status TEXT NOT NULL,
  variables_schema JSONB NOT NULL,
  preview TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, template_key, language)
);

CREATE TABLE whatsapp_notification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  recipient_phone TEXT NOT NULL,
  template_key TEXT NOT NULL,
  variables JSONB NOT NULL,
  meta_message_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('queued','sent','delivered','read','failed')),
  failure_code TEXT,
  failure_reason TEXT,
  sent_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  read_at TIMESTAMPTZ,
  cost_pkr NUMERIC(10,4)
);
