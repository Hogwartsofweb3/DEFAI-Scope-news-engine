-- Migration 0002: Outliers, Interest Graph & Post Performance Telemetry

CREATE TABLE IF NOT EXISTS outlier_alerts (
  id TEXT PRIMARY KEY,
  account_handle TEXT NOT NULL,
  post_url TEXT NOT NULL,
  snippet TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Markets',
  seen_at_age_min INTEGER NOT NULL,
  views_at_seen INTEGER NOT NULL,
  author_baseline_views INTEGER NOT NULL,
  multiple DOUBLE PRECISION NOT NULL,
  forecast_24h_views INTEGER NOT NULL,
  real_24h_views INTEGER,
  status TEXT NOT NULL DEFAULT 'watching',
  detected_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS interest_topics (
  id TEXT PRIMARY KEY,
  topic TEXT NOT NULL,
  cluster TEXT NOT NULL,
  part TEXT NOT NULL DEFAULT 'core',
  strength_multiple DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  heat_multiple DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  post_count INTEGER NOT NULL DEFAULT 0,
  stories_this_week INTEGER NOT NULL DEFAULT 0,
  linked_to TEXT[] NOT NULL DEFAULT '{}'
);

ALTER TABLE drafts
  ADD COLUMN IF NOT EXISTS views_24h INTEGER,
  ADD COLUMN IF NOT EXISTS likes_24h INTEGER,
  ADD COLUMN IF NOT EXISTS reposts_24h INTEGER,
  ADD COLUMN IF NOT EXISTS replies_24h INTEGER;
