-- apps/api/migrations/016_websocket_outbox.sql
-- Part 16 — WebSocket Event System (Outbox Pattern)

CREATE TABLE event_outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  outlet_id UUID REFERENCES outlets(id) ON DELETE CASCADE,
  topic TEXT NOT NULL, -- e.g., 'order.created', 'fraud.alert'
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processed', 'failed')),
  error_text TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ
);

-- Index for the background worker to quickly find pending events
CREATE INDEX idx_event_outbox_pending ON event_outbox(created_at) WHERE status = 'pending';
