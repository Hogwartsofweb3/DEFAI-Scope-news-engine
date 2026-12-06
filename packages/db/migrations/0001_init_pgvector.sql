-- DEFAI Scope News Engine — Supabase PostgreSQL + pgvector Migration
-- Run this in Supabase SQL Editor or via `pnpm db:push`

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  url_or_handle TEXT NOT NULL,
  tier INTEGER NOT NULL DEFAULT 2,
  category TEXT NOT NULL DEFAULT 'General',
  enabled BOOLEAN NOT NULL DEFAULT true,
  poll_interval_sec INTEGER NOT NULL DEFAULT 30,
  last_item_at TIMESTAMPTZ,
  median_lag_sec INTEGER NOT NULL DEFAULT 20,
  item_count INTEGER NOT NULL DEFAULT 0,
  error_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT
);

CREATE TABLE IF NOT EXISTS stories (
  id TEXT PRIMARY KEY,
  canonical_title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'DeFi & AI',
  story_type TEXT NOT NULL DEFAULT 'breaking',
  source_count INTEGER NOT NULL DEFAULT 1,
  source_urls TEXT[] NOT NULL DEFAULT '{}',
  matched_coin_ids TEXT[] NOT NULL DEFAULT '{}',
  score DOUBLE PRECISION NOT NULL DEFAULT 0,
  urgent BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'new',
  embedding vector(384),
  first_seen_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS stories_embedding_ivfflat_idx
  ON stories USING hnsw (embedding vector_cosine_ops);

CREATE TABLE IF NOT EXISTS raw_items (
  id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
  source_name TEXT NOT NULL,
  source_tier INTEGER NOT NULL DEFAULT 2,
  external_id TEXT NOT NULL,
  url TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  published_at TIMESTAMPTZ NOT NULL,
  detected_at TIMESTAMPTZ NOT NULL,
  ingest_lag_sec INTEGER NOT NULL DEFAULT 0,
  matched_coin_ids TEXT[] NOT NULL DEFAULT '{}',
  matched_keywords TEXT[] NOT NULL DEFAULT '{}',
  filter_status TEXT NOT NULL,
  drop_reason TEXT,
  story_id TEXT REFERENCES stories(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS market_snapshots (
  id TEXT PRIMARY KEY,
  story_id TEXT REFERENCES stories(id) ON DELETE CASCADE,
  coin_id TEXT NOT NULL,
  symbol TEXT NOT NULL,
  name TEXT NOT NULL,
  current_price DOUBLE PRECISION NOT NULL,
  ath DOUBLE PRECISION NOT NULL,
  ath_change_pct DOUBLE PRECISION NOT NULL,
  market_cap DOUBLE PRECISION NOT NULL,
  volume_24h DOUBLE PRECISION NOT NULL,
  change_24h DOUBLE PRECISION NOT NULL,
  sector_context_json JSONB,
  defillama_json JSONB,
  fetched_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS drafts (
  id TEXT PRIMARY KEY,
  story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  brand_id TEXT NOT NULL DEFAULT 'defai-scope',
  original_copy TEXT NOT NULL,
  edited_copy TEXT,
  opener TEXT NOT NULL DEFAULT 'JUST IN:',
  reasoning TEXT NOT NULL DEFAULT '',
  score DOUBLE PRECISION NOT NULL DEFAULT 0,
  urgent BOOLEAN NOT NULL DEFAULT false,
  graphic_template TEXT,
  graphic_payload JSONB,
  graphic_data_url TEXT,
  source_urls TEXT[] NOT NULL DEFAULT '{}',
  llm_model TEXT NOT NULL DEFAULT 'claude-haiku-4.5',
  llm_cost_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'queued',
  rejection_reason TEXT,
  dispatch_mode TEXT NOT NULL DEFAULT 'jitter',
  scheduled_for TIMESTAMPTZ,
  x_post_id TEXT,
  created_at TIMESTAMPTZ NOT NULL,
  approved_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS feedback_events (
  id TEXT PRIMARY KEY,
  draft_id TEXT NOT NULL REFERENCES drafts(id) ON DELETE CASCADE,
  editor_name TEXT NOT NULL,
  action TEXT NOT NULL,
  original_text TEXT NOT NULL,
  final_text TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  promote_to_rule BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS style_rules (
  id TEXT PRIMARY KEY,
  brand_id TEXT NOT NULL DEFAULT 'defai-scope',
  rule_type TEXT NOT NULL,
  instruction TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  source_feedback_count INTEGER NOT NULL DEFAULT 1,
  priority INTEGER NOT NULL DEFAULT 50,
  created_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS coin_cache (
  coin_id TEXT PRIMARY KEY,
  symbol TEXT NOT NULL,
  name TEXT NOT NULL,
  platforms_json JSONB,
  is_trending BOOLEAN NOT NULL DEFAULT false,
  market_cap_rank INTEGER,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS safety_settings (
  brand_id TEXT PRIMARY KEY,
  brand_name TEXT NOT NULL,
  x_handle TEXT NOT NULL,
  live_posting_enabled BOOLEAN NOT NULL DEFAULT false,
  daily_post_cap INTEGER NOT NULL DEFAULT 35,
  posts_today INTEGER NOT NULL DEFAULT 0,
  jitter_min_sec INTEGER NOT NULL DEFAULT 15,
  jitter_max_sec INTEGER NOT NULL DEFAULT 90,
  same_story_cooldown_min INTEGER NOT NULL DEFAULT 10,
  near_duplicate_threshold DOUBLE PRECISION NOT NULL DEFAULT 0.8,
  daily_llm_budget_usd DOUBLE PRECISION NOT NULL DEFAULT 2.0,
  llm_spend_today_usd DOUBLE PRECISION NOT NULL DEFAULT 0.0,
  daily_read_budget_usd DOUBLE PRECISION NOT NULL DEFAULT 1.5,
  read_spend_today_usd DOUBLE PRECISION NOT NULL DEFAULT 0.0,
  telegram_alerts_enabled BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS pipeline_metrics (
  id TEXT PRIMARY KEY,
  stage TEXT NOT NULL,
  duration_ms INTEGER NOT NULL,
  provider TEXT NOT NULL,
  calls_count INTEGER NOT NULL DEFAULT 1,
  cost_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
  recorded_at TIMESTAMPTZ NOT NULL
);
