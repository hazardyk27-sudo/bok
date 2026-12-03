-- Additive preview-only migration; never run against production.
CREATE TABLE IF NOT EXISTS goal_rush_rounds (
 id text PRIMARY KEY,
 session_id text NOT NULL,
 idempotency_key text NOT NULL,
 stake_cents bigint NOT NULL CHECK(stake_cents > 0),
 payout_cents bigint NOT NULL CHECK(payout_cents >= 0),
 result jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(session_id,idempotency_key)
);
CREATE INDEX IF NOT EXISTS goal_rush_rounds_session_created_idx ON goal_rush_rounds(session_id,created_at DESC);
