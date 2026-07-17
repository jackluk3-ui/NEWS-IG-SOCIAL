-- NEWS-IG-SOCIAL database schema (Postgres 13+ / Supabase)
-- Applied by: npm run migrate

CREATE TABLE IF NOT EXISTS fact_records (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- hash of source_url + normalized headline, used for dedupe on ingest
  dedupe_hash   TEXT UNIQUE NOT NULL,
  headline_fact TEXT NOT NULL,
  key_points    JSONB NOT NULL DEFAULT '[]',
  entities      JSONB NOT NULL DEFAULT '[]',
  event_time    TIMESTAMPTZ,
  source_name   TEXT NOT NULL,
  source_url    TEXT NOT NULL,
  category      TEXT NOT NULL,
  fetched_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- new: not yet drafted | drafted: caption+image generated | skipped
  status        TEXT NOT NULL DEFAULT 'new'
);

CREATE INDEX IF NOT EXISTS idx_fact_records_status ON fact_records (status);

CREATE TABLE IF NOT EXISTS drafts (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fact_id      UUID NOT NULL REFERENCES fact_records(id) ON DELETE CASCADE,
  headline     TEXT NOT NULL,
  body         TEXT NOT NULL,
  cta          TEXT NOT NULL,
  hashtags     JSONB NOT NULL DEFAULT '[]',
  -- filename of the rendered cover image inside IMAGE_OUTPUT_DIR
  image_file   TEXT,
  -- pending: awaiting review | approved: in publish queue |
  -- rejected | published | failed (gave up after retries)
  status       TEXT NOT NULL DEFAULT 'pending',
  -- publish slot assigned when approved (08:00 / 12:30 / 20:00 HKT)
  scheduled_at TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_drafts_status ON drafts (status);
CREATE INDEX IF NOT EXISTS idx_drafts_scheduled ON drafts (status, scheduled_at);

CREATE TABLE IF NOT EXISTS publish_log (
  id          BIGSERIAL PRIMARY KEY,
  draft_id    UUID NOT NULL REFERENCES drafts(id) ON DELETE CASCADE,
  attempt     INT NOT NULL,
  ok          BOOLEAN NOT NULL,
  ig_media_id TEXT,
  error       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
