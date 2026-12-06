import {
  pgTable,
  text,
  integer,
  boolean,
  doublePrecision,
  timestamp,
  jsonb,
  vector,
  index,
} from "drizzle-orm/pg-core";

export const sources = pgTable("sources", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull(), // rss | x_account | exchange_api | telegram | official
  urlOrHandle: text("url_or_handle").notNull(),
  tier: integer("tier").notNull().default(2),
  category: text("category").notNull().default("General"),
  enabled: boolean("enabled").notNull().default(true),
  pollIntervalSec: integer("poll_interval_sec").notNull().default(30),
  lastItemAt: timestamp("last_item_at", { withTimezone: true }),
  medianLagSec: integer("median_lag_sec").notNull().default(20),
  itemCount: integer("item_count").notNull().default(0),
  errorCount: integer("error_count").notNull().default(0),
  lastError: text("last_error"),
});

export const rawItems = pgTable(
  "raw_items",
  {
    id: text("id").primaryKey(),
    sourceId: text("source_id")
      .notNull()
      .references(() => sources.id, { onDelete: "cascade" }),
    sourceName: text("source_name").notNull(),
    sourceTier: integer("source_tier").notNull().default(2),
    externalId: text("external_id").notNull(),
    url: text("url").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull().default(""),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull(),
    detectedAt: timestamp("detected_at", { withTimezone: true }).notNull(),
    ingestLagSec: integer("ingest_lag_sec").notNull().default(0),
    matchedCoinIds: text("matched_coin_ids").array().notNull().default([]),
    matchedKeywords: text("matched_keywords").array().notNull().default([]),
    filterStatus: text("filter_status").notNull(), // passed | dropped_noise | duplicate
    dropReason: text("drop_reason"),
    storyId: text("story_id"),
  },
  (table) => [
    index("raw_items_detected_idx").on(table.detectedAt),
    index("raw_items_external_idx").on(table.externalId),
  ]
);

export const stories = pgTable(
  "stories",
  {
    id: text("id").primaryKey(),
    canonicalTitle: text("canonical_title").notNull(),
    summary: text("summary").notNull().default(""),
    category: text("category").notNull().default("DeFi & AI"),
    storyType: text("story_type").notNull().default("breaking"),
    sourceCount: integer("source_count").notNull().default(1),
    sourceUrls: text("source_urls").array().notNull().default([]),
    matchedCoinIds: text("matched_coin_ids").array().notNull().default([]),
    score: doublePrecision("score").notNull().default(0),
    urgent: boolean("urgent").notNull().default(false),
    status: text("status").notNull().default("new"),
    embedding: vector("embedding", { dimensions: 384 }),
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("stories_first_seen_idx").on(table.firstSeenAt)]
);

export const marketSnapshots = pgTable("market_snapshots", {
  id: text("id").primaryKey(),
  storyId: text("story_id").references(() => stories.id, { onDelete: "cascade" }),
  coinId: text("coin_id").notNull(),
  symbol: text("symbol").notNull(),
  name: text("name").notNull(),
  currentPrice: doublePrecision("current_price").notNull(),
  ath: doublePrecision("ath").notNull(),
  athChangePct: doublePrecision("ath_change_pct").notNull(),
  marketCap: doublePrecision("market_cap").notNull(),
  volume24h: doublePrecision("volume_24h").notNull(),
  change24h: doublePrecision("change_24h").notNull(),
  sectorContextJson: jsonb("sector_context_json"),
  defiLlamaJson: jsonb("defillama_json"),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull(),
});

export const drafts = pgTable("drafts", {
  id: text("id").primaryKey(),
  storyId: text("story_id")
    .notNull()
    .references(() => stories.id, { onDelete: "cascade" }),
  brandId: text("brand_id").notNull().default("defai-scope"),
  originalCopy: text("original_copy").notNull(),
  editedCopy: text("edited_copy"),
  opener: text("opener").notNull().default("JUST IN:"),
  reasoning: text("reasoning").notNull().default(""),
  score: doublePrecision("score").notNull().default(0),
  urgent: boolean("urgent").notNull().default(false),
  graphicTemplate: text("graphic_template"),
  graphicPayload: jsonb("graphic_payload"),
  graphicDataUrl: text("graphic_data_url"),
  sourceUrls: text("source_urls").array().notNull().default([]),
  llmModel: text("llm_model").notNull().default("claude-haiku-4.5"),
  llmCostUsd: doublePrecision("llm_cost_usd").notNull().default(0),
  status: text("status").notNull().default("queued"),
  rejectionReason: text("rejection_reason"),
  dispatchMode: text("dispatch_mode").notNull().default("jitter"),
  scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
  xPostId: text("x_post_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  publishedAt: timestamp("published_at", { withTimezone: true }),
});

export const feedbackEvents = pgTable("feedback_events", {
  id: text("id").primaryKey(),
  draftId: text("draft_id")
    .notNull()
    .references(() => drafts.id, { onDelete: "cascade" }),
  editorName: text("editor_name").notNull(),
  action: text("action").notNull(), // approved_as_written | approved_edited | rejected
  originalText: text("original_text").notNull(),
  finalText: text("final_text").notNull(),
  note: text("note").notNull().default(""),
  promoteToRule: boolean("promote_to_rule").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
});

export const styleRules = pgTable("style_rules", {
  id: text("id").primaryKey(),
  brandId: text("brand_id").notNull().default("defai-scope"),
  ruleType: text("rule_type").notNull(),
  instruction: text("instruction").notNull(),
  active: boolean("active").notNull().default(true),
  sourceFeedbackCount: integer("source_feedback_count").notNull().default(1),
  priority: integer("priority").notNull().default(50),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
});

export const coinCache = pgTable("coin_cache", {
  coinId: text("coin_id").primaryKey(),
  symbol: text("symbol").notNull(),
  name: text("name").notNull(),
  platformsJson: jsonb("platforms_json"),
  isTrending: boolean("is_trending").notNull().default(false),
  marketCapRank: integer("market_cap_rank"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
});

export const safetySettings = pgTable("safety_settings", {
  brandId: text("brand_id").primaryKey(),
  brandName: text("brand_name").notNull(),
  xHandle: text("x_handle").notNull(),
  livePostingEnabled: boolean("live_posting_enabled").notNull().default(false),
  dailyPostCap: integer("daily_post_cap").notNull().default(35),
  postsToday: integer("posts_today").notNull().default(0),
  jitterMinSec: integer("jitter_min_sec").notNull().default(15),
  jitterMaxSec: integer("jitter_max_sec").notNull().default(90),
  sameStoryCooldownMin: integer("same_story_cooldown_min").notNull().default(10),
  nearDuplicateThreshold: doublePrecision("near_duplicate_threshold")
    .notNull()
    .default(0.8),
  dailyLlmBudgetUsd: doublePrecision("daily_llm_budget_usd")
    .notNull()
    .default(2.0),
  llmSpendTodayUsd: doublePrecision("llm_spend_today_usd")
    .notNull()
    .default(0.0),
  dailyReadBudgetUsd: doublePrecision("daily_read_budget_usd")
    .notNull()
    .default(1.5),
  readSpendTodayUsd: doublePrecision("read_spend_today_usd")
    .notNull()
    .default(0.0),
  telegramAlertsEnabled: boolean("telegram_alerts_enabled")
    .notNull()
    .default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
});

export const pipelineMetrics = pgTable("pipeline_metrics", {
  id: text("id").primaryKey(),
  stage: text("stage").notNull(),
  durationMs: integer("duration_ms").notNull(),
  provider: text("provider").notNull(),
  callsCount: integer("calls_count").notNull().default(1),
  costUsd: doublePrecision("cost_usd").notNull().default(0),
  recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
});
