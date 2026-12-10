export type SourceType =
  | "rss"
  | "x_account"
  | "exchange_api"
  | "telegram"
  | "official";

export type SourceTier = 1 | 2 | 3;

export interface Source {
  id: string;
  name: string;
  type: SourceType;
  urlOrHandle: string;
  tier: SourceTier;
  category: string;
  enabled: boolean;
  pollIntervalSec: number;
  lastItemAt: string | null;
  medianLagSec: number;
  itemCount: number;
  errorCount: number;
  lastError: string | null;
}

export type FilterStatus = "passed" | "dropped_noise" | "duplicate";

export interface RawItem {
  id: string;
  sourceId: string;
  sourceName: string;
  sourceTier: SourceTier;
  externalId: string;
  url: string;
  title: string;
  body: string;
  publishedAt: string;
  detectedAt: string;
  ingestLagSec: number;
  matchedCoinIds: string[];
  matchedKeywords: string[];
  filterStatus: FilterStatus;
  dropReason: string | null;
  storyId: string | null;
}

export type StoryType =
  | "breaking"
  | "analysis"
  | "listing"
  | "milestone"
  | "sector_move";

export type StoryStatus =
  | "new"
  | "enriched"
  | "drafted"
  | "published"
  | "ignored";

export interface Story {
  id: string;
  canonicalTitle: string;
  summary: string;
  category: string;
  storyType: StoryType;
  sourceCount: number;
  sourceUrls: string[];
  matchedCoinIds: string[];
  score: number;
  urgent: boolean;
  status: StoryStatus;
  embedding?: number[];
  firstSeenAt: string;
  updatedAt: string;
}

export interface MarketSnapshot {
  id: string;
  storyId: string | null;
  coinId: string;
  symbol: string;
  name: string;
  currentPrice: number;
  ath: number;
  athChangePct: number;
  marketCap: number;
  volume24h: number;
  change24h: number;
  image?: string;
  sectorContext?: {
    categoryName: string;
    categoryChange24h: number;
    defiMarketCapUsd?: number;
    defiVolume24hUsd?: number;
  };
  defiLlama?: {
    protocolName: string;
    tvlUsd: number;
    tvlChange24h?: number;
    fees24hUsd?: number;
  };
  fetchedAt: string;
}

export type DraftStatus =
  | "queued"
  | "approved"
  | "scheduled"
  | "published"
  | "rejected"
  | "skipped";

export type DispatchMode = "immediate" | "jitter";

export type GraphicTemplateId =
  | "ath-tier-list"
  | "breaking-headline"
  | "sector-movers"
  | "tvl-milestone";

export interface Draft {
  id: string;
  storyId: string;
  brandId: string;
  originalCopy: string;
  editedCopy: string | null;
  opener: string;
  reasoning: string;
  score: number;
  urgent: boolean;
  graphicTemplate: GraphicTemplateId | null;
  graphicPayload: Record<string, unknown> | null;
  graphicDataUrl: string | null;
  marketSnapshots: MarketSnapshot[];
  sourceUrls: string[];
  llmModel: string;
  llmCostUsd: number;
  status: DraftStatus;
  rejectionReason: string | null;
  dispatchMode: DispatchMode;
  scheduledFor: string | null;
  xPostId: string | null;
  createdAt: string;
  approvedAt: string | null;
  publishedAt: string | null;
  /** Optional post-publish performance telemetry */
  views24h?: number;
  likes24h?: number;
  reposts24h?: number;
  replies24h?: number;
}

export interface OutlierAlert {
  id: string;
  accountHandle: string;
  postUrl: string;
  snippet: string;
  category: string;
  seenAtAgeMin: number;
  viewsAtSeen: number;
  authorBaselineViews: number;
  multiple: number;
  forecast24hViews: number;
  real24hViews: number | null;
  status: "watching" | "confirmed_hit" | "false_alarm";
  detectedAt: string;
}

export interface InterestTopicNode {
  id: string;
  topic: string;
  cluster: string;
  part: "core" | "related" | "emerging";
  strengthMultiple: number; // x-axis: post performance vs account normal (1.0x = normal)
  heatMultiple: number; // y-axis: last 6h story volume vs normal (>1.5x = hot)
  postCount: number;
  storiesThisWeek: number;
  linkedTo: string[];
}

export interface PerformanceBreakdownRow {
  label: string;
  posts: number;
  avgMultiple: number;
  avgViews: number;
  confidence: "high" | "medium" | "low";
}

export interface PerformanceSummary {
  totalPublished: number;
  approvedAsWrittenPct: number;
  approvedAfterEditPct: number;
  rejectedPct: number;
  medianDetectLagSec: number;
  medianPublishCycleMin: number;
  byTopic: PerformanceBreakdownRow[];
  byOpener: PerformanceBreakdownRow[];
  byFormat: PerformanceBreakdownRow[];
  bySource: PerformanceBreakdownRow[];
}

export type FeedbackAction =
  | "approved_as_written"
  | "approved_edited"
  | "rejected";

export interface FeedbackEvent {
  id: string;
  draftId: string;
  editorName: string;
  action: FeedbackAction;
  originalText: string;
  finalText: string;
  note: string;
  promoteToRule: boolean;
  createdAt: string;
}

export type StyleRuleType =
  | "opener"
  | "formatting"
  | "banned_phrase"
  | "graphic_layout"
  | "tone";

export interface StyleRule {
  id: string;
  brandId: string;
  ruleType: StyleRuleType;
  instruction: string;
  active: boolean;
  sourceFeedbackCount: number;
  priority: number;
  createdAt: string;
}

export interface CoinCacheEntry {
  coinId: string;
  symbol: string;
  name: string;
  platforms?: Record<string, string>;
  isTrending: boolean;
  marketCapRank: number | null;
  updatedAt: string;
}

export interface SafetySettings {
  brandId: string;
  brandName: string;
  xHandle: string;
  livePostingEnabled: boolean;
  dailyPostCap: number;
  postsToday: number;
  jitterMinSec: number;
  jitterMaxSec: number;
  sameStoryCooldownMin: number;
  nearDuplicateThreshold: number;
  outlierThresholdMultiple: number;
  dailyLlmBudgetUsd: number;
  llmSpendTodayUsd: number;
  dailyReadBudgetUsd: number;
  readSpendTodayUsd: number;
  telegramAlertsEnabled: boolean;
  updatedAt: string;
}

export interface PipelineMetric {
  id: string;
  stage:
    | "ingest"
    | "filter"
    | "dedupe"
    | "enrich"
    | "graphics"
    | "score"
    | "draft"
    | "dispatch";
  durationMs: number;
  provider: string;
  callsCount: number;
  costUsd: number;
  recordedAt: string;
}

export interface AthTierItem {
  symbol: string;
  name: string;
  currentPrice: number;
  ath: number;
  athChangePct: number;
  marketCap: number;
  image?: string;
}

export interface AthTierListPayload {
  title: string;
  subtitle: string;
  timestampLabel: string;
  items: AthTierItem[];
}

export interface BreakingHeadlinePayload {
  opener: string;
  headline: string;
  subline?: string;
  category: string;
  timestampLabel: string;
  flagEmoji?: string;
  ticker?: {
    symbol: string;
    price: number;
    change24h: number;
    marketCap?: number;
  };
}

export interface SectorMoversPayload {
  title: string;
  sectorName: string;
  sectorChange24h: number;
  timestampLabel: string;
  movers: Array<{
    symbol: string;
    name: string;
    price: number;
    change24h: number;
    volume24h: number;
  }>;
}

export interface TvlMilestonePayload {
  protocolName: string;
  chain?: string;
  headline: string;
  tvlUsd: number;
  tvlChange24h: number;
  fees24hUsd?: number;
  tokenSymbol?: string;
  tokenPrice?: number;
  tokenChange24h?: number;
  timestampLabel: string;
}
