import fs from "node:fs";
import path from "node:path";
import {
  DEFAULT_SAFETY_SETTINGS,
  DEFAULT_SOURCES,
  DEFAULT_STYLE_RULES,
  type CoinCacheEntry,
  type Draft,
  type FeedbackEvent,
  type InterestTopicNode,
  type OutlierAlert,
  type PerformanceSummary,
  type PipelineMetric,
  type RawItem,
  type SafetySettings,
  type Source,
  type Story,
  type StyleRule,
} from "@defai/shared";

export interface EngineState {
  sources: Source[];
  rawItems: RawItem[];
  stories: Story[];
  drafts: Draft[];
  feedbackEvents: FeedbackEvent[];
  styleRules: StyleRule[];
  coinCache: CoinCacheEntry[];
  safetySettings: SafetySettings;
  metrics: PipelineMetric[];
  outliers: OutlierAlert[];
  interestTopics: InterestTopicNode[];
}

function getDefaultOutliers(minsAgo: (m: number) => string): OutlierAlert[] {
  return [
    {
      id: "out-1",
      accountHandle: "@TreeNewsFeed",
      postUrl: "https://x.com/TreeNewsFeed",
      snippet: "BREAKING: Hyperliquid surpasses $4.2B TVL with record 24h decentralized perpetuals volume.",
      category: "DeFi · Perps",
      seenAtAgeMin: 18,
      viewsAtSeen: 42_600,
      authorBaselineViews: 9_800,
      multiple: 4.35,
      forecast24hViews: 310_000,
      real24hViews: null,
      status: "watching",
      detectedAt: minsAgo(14),
    },
    {
      id: "out-2",
      accountHandle: "@DeItaone",
      postUrl: "https://x.com/DeItaone",
      snippet: "SEC issues updated guidance on institutional staking and tokenized treasuries.",
      category: "Regulation · RWA",
      seenAtAgeMin: 25,
      viewsAtSeen: 118_400,
      authorBaselineViews: 31_000,
      multiple: 3.82,
      forecast24hViews: 640_000,
      real24hViews: 598_200,
      status: "confirmed_hit",
      detectedAt: minsAgo(95),
    },
    {
      id: "out-3",
      accountHandle: "@WatcherGuru",
      postUrl: "https://x.com/WatcherGuru",
      snippet: "JUST IN: AI Agent tokens surge +11% in 24h led by $TAO, $VIRTUAL, and $RENDER.",
      category: "AI Agents",
      seenAtAgeMin: 32,
      viewsAtSeen: 96_500,
      authorBaselineViews: 29_200,
      multiple: 3.3,
      forecast24hViews: 480_000,
      real24hViews: null,
      status: "watching",
      detectedAt: minsAgo(41),
    },
  ];
}

function getDefaultInterestTopics(): InterestTopicNode[] {
  return [
    { id: "t-defi-perps", topic: "DeFi Perps & DEXs", cluster: "DeFi", part: "core", strengthMultiple: 1.46, heatMultiple: 2.35, postCount: 24, storiesThisWeek: 412, linkedTo: ["Hyperliquid", "TVL Milestones"] },
    { id: "t-ai-agents", topic: "AI Agents & DeFAI", cluster: "AI", part: "core", strengthMultiple: 1.52, heatMultiple: 2.84, postCount: 19, storiesThisWeek: 368, linkedTo: ["Compute & GPUs", "Token Launches"] },
    { id: "t-btc-macro", topic: "Bitcoin & Macro", cluster: "Markets", part: "core", strengthMultiple: 1.24, heatMultiple: 1.92, postCount: 38, storiesThisWeek: 620, linkedTo: ["Fed & Rates", "ETF Flows"] },
    { id: "t-rwa", topic: "RWA & Tokenization", cluster: "DeFi", part: "core", strengthMultiple: 1.31, heatMultiple: 1.74, postCount: 15, storiesThisWeek: 215, linkedTo: ["Regulation", "Stablecoins"] },
    { id: "t-listings", topic: "Exchange Listings", cluster: "Markets", part: "core", strengthMultiple: 1.38, heatMultiple: 1.58, postCount: 22, storiesThisWeek: 184, linkedTo: ["DeFi Perps & DEXs"] },
    { id: "t-regulation", topic: "SEC / Policy & Law", cluster: "Policy", part: "core", strengthMultiple: 1.18, heatMultiple: 1.67, postCount: 20, storiesThisWeek: 290, linkedTo: ["ETF Flows", "RWA & Tokenization"] },
    { id: "t-stablecoins", topic: "Stablecoin Flows", cluster: "DeFi", part: "related", strengthMultiple: 1.12, heatMultiple: 1.42, postCount: 11, storiesThisWeek: 162, linkedTo: ["RWA & Tokenization"] },
    { id: "t-security", topic: "Exploits & Security", cluster: "Security", part: "related", strengthMultiple: 1.61, heatMultiple: 2.15, postCount: 9, storiesThisWeek: 128, linkedTo: ["DeFi Perps & DEXs"] },
    { id: "t-l2", topic: "L2s & Restaking", cluster: "Infra", part: "related", strengthMultiple: 0.94, heatMultiple: 1.08, postCount: 14, storiesThisWeek: 245, linkedTo: ["DeFi Perps & DEXs"] },
    { id: "t-ai-infra", topic: "AI Chips & Labs", cluster: "AI", part: "emerging", strengthMultiple: 1.29, heatMultiple: 2.04, postCount: 8, storiesThisWeek: 310, linkedTo: ["AI Agents & DeFAI"] },
  ];
}

function getDefaultSeedState(): EngineState {
  const now = new Date();
  const minsAgo = (m: number) => new Date(now.getTime() - m * 60_000).toISOString();

  const seedStories: Story[] = [
    {
      id: "story-seed-1",
      canonicalTitle: "Hyperliquid TVL surges past $4.2B as DeFi perps volume hits new weekly high",
      summary:
        "Hyperliquid protocol TVL crossed $4.2B while 24h decentralized perpetuals volume reached $11.8B across DeFi venues.",
      category: "DeFi",
      storyType: "milestone",
      sourceCount: 3,
      sourceUrls: [
        "https://defillama.com/protocol/hyperliquid",
        "https://www.theblock.co/rss.xml",
      ],
      matchedCoinIds: ["hyperliquid", "ethereum"],
      score: 9.1,
      urgent: true,
      status: "drafted",
      firstSeenAt: minsAgo(4),
      updatedAt: minsAgo(3),
    },
    {
      id: "story-seed-2",
      canonicalTitle: "Bittensor ($TAO) leads AI Agents sector rally with +14.6% 24h surge",
      summary:
        "AI Agent tokens outperformed the broader crypto market as Bittensor, Virtuals, and Render saw sharp volume rotation.",
      category: "AI Agents",
      storyType: "sector_move",
      sourceCount: 2,
      sourceUrls: ["https://www.coingecko.com/en/categories/artificial-intelligence"],
      matchedCoinIds: ["bittensor", "render-token", "near"],
      score: 8.6,
      urgent: true,
      status: "drafted",
      firstSeenAt: minsAgo(11),
      updatedAt: minsAgo(10),
    },
    {
      id: "story-seed-3",
      canonicalTitle: "Major crypto assets trade 35% to 75% below all-time highs in live CoinGecko snapshot",
      summary:
        "Automated Distance from ATH tier list generated directly from live CoinGecko /coins/markets telemetry.",
      category: "Markets",
      storyType: "analysis",
      sourceCount: 1,
      sourceUrls: ["https://www.coingecko.com/"],
      matchedCoinIds: ["bitcoin", "ethereum", "solana", "aave", "chainlink"],
      score: 8.2,
      urgent: false,
      status: "published",
      firstSeenAt: minsAgo(140),
      updatedAt: minsAgo(135),
    },
  ];

  const seedDrafts: Draft[] = [
    {
      id: "draft-seed-1",
      storyId: "story-seed-1",
      brandId: "defai-scope",
      originalCopy:
        "BREAKING: Hyperliquid TVL just crossed $4.20B (+8.4% 24h) as DeFi perpetuals volume hits a new weekly record.\n\n$HYPE is trading at $28.40 (+9.2% 24h) with $9.4B market cap.",
      editedCopy: null,
      opener: "BREAKING:",
      reasoning:
        "Tier 1 DeFi milestone verified via DeFiLlama TVL + CoinGecko live price. High relevance to @defaiscope DeFi core audience.",
      score: 9.1,
      urgent: true,
      graphicTemplate: "tvl-milestone",
      graphicPayload: {
        protocolName: "Hyperliquid",
        chain: "HyperEVM / L1",
        headline: "Hyperliquid TVL Crosses $4.20B",
        tvlUsd: 4_200_000_000,
        tvlChange24h: 8.4,
        fees24hUsd: 3_420_000,
        tokenSymbol: "HYPE",
        tokenPrice: 28.4,
        tokenChange24h: 9.2,
        timestampLabel: "LIVE · DEFILLAMA + COINGECKO",
      },
      graphicDataUrl: null,
      marketSnapshots: [
        {
          id: "snap-1",
          storyId: "story-seed-1",
          coinId: "hyperliquid",
          symbol: "HYPE",
          name: "Hyperliquid",
          currentPrice: 28.4,
          ath: 35.02,
          athChangePct: -18.9,
          marketCap: 9_400_000_000,
          volume24h: 412_000_000,
          change24h: 9.2,
          defiLlama: {
            protocolName: "Hyperliquid",
            tvlUsd: 4_200_000_000,
            tvlChange24h: 8.4,
            fees24hUsd: 3_420_000,
          },
          fetchedAt: minsAgo(3),
        },
      ],
      sourceUrls: ["https://defillama.com/protocol/hyperliquid"],
      llmModel: "claude-haiku-4.5",
      llmCostUsd: 0.0021,
      status: "queued",
      rejectionReason: null,
      dispatchMode: "immediate",
      scheduledFor: null,
      xPostId: null,
      createdAt: minsAgo(3),
      approvedAt: null,
      publishedAt: null,
    },
    {
      id: "draft-seed-2",
      storyId: "story-seed-2",
      brandId: "defai-scope",
      originalCopy:
        "JUST IN: AI Agents sector jumps +11.2% in 24h as capital rotates out of majors.\n\n$TAO leads at $542.10 (+14.6%), followed by $RENDER (+9.4%) and $NEAR (+7.1%).",
      editedCopy: null,
      opener: "JUST IN:",
      reasoning:
        "Strong DeFi + AI sector rotation detected via CoinGecko /coins/categories. Zero-hallucination prices locked from /coins/markets.",
      score: 8.6,
      urgent: true,
      graphicTemplate: "sector-movers",
      graphicPayload: {
        title: "AI Agents Sector Surge (24h)",
        sectorName: "AI Agents & DeFAI",
        sectorChange24h: 11.2,
        timestampLabel: "LIVE · COINGECKO CATEGORIES",
        movers: [
          { symbol: "TAO", name: "Bittensor", price: 542.1, change24h: 14.6, volume24h: 385_000_000 },
          { symbol: "RENDER", name: "Render", price: 8.94, change24h: 9.4, volume24h: 290_000_000 },
          { symbol: "NEAR", name: "NEAR Protocol", price: 6.42, change24h: 7.1, volume24h: 510_000_000 },
          { symbol: "FET", name: "Artificial Superintelligence", price: 1.88, change24h: 6.3, volume24h: 215_000_000 },
          { symbol: "VIRTUAL", name: "Virtuals Protocol", price: 2.31, change24h: 12.8, volume24h: 198_000_000 },
        ],
      },
      graphicDataUrl: null,
      marketSnapshots: [
        {
          id: "snap-2",
          storyId: "story-seed-2",
          coinId: "bittensor",
          symbol: "TAO",
          name: "Bittensor",
          currentPrice: 542.1,
          ath: 757.6,
          athChangePct: -28.4,
          marketCap: 4_010_000_000,
          volume24h: 385_000_000,
          change24h: 14.6,
          sectorContext: {
            categoryName: "Artificial Intelligence",
            categoryChange24h: 11.2,
          },
          fetchedAt: minsAgo(10),
        },
      ],
      sourceUrls: ["https://www.coingecko.com/en/categories/artificial-intelligence"],
      llmModel: "claude-haiku-4.5",
      llmCostUsd: 0.0019,
      status: "queued",
      rejectionReason: null,
      dispatchMode: "jitter",
      scheduledFor: null,
      xPostId: null,
      createdAt: minsAgo(10),
      approvedAt: null,
      publishedAt: null,
    },
    {
      id: "draft-seed-published-1",
      storyId: "story-seed-3",
      brandId: "defai-scope",
      originalCopy:
        "NEW: Live Distance From ATH snapshot across top crypto & DeFi assets.\n\n$HYPE (-18.9%) and $TAO (-28.4%) hold closest to highs while $BTC sits -55.2% below ATH.",
      editedCopy: null,
      opener: "NEW:",
      reasoning: "Automated CoinGecko /coins/markets ATH Tier List card.",
      score: 8.2,
      urgent: false,
      graphicTemplate: "ath-tier-list",
      graphicPayload: null,
      graphicDataUrl: null,
      marketSnapshots: [],
      sourceUrls: ["https://www.coingecko.com/"],
      llmModel: "claude-haiku-4.5",
      llmCostUsd: 0.0018,
      status: "published",
      rejectionReason: null,
      dispatchMode: "immediate",
      scheduledFor: null,
      xPostId: "demo-1900214",
      createdAt: minsAgo(138),
      approvedAt: minsAgo(136),
      publishedAt: minsAgo(135),
      views24h: 28_400,
      likes24h: 642,
      reposts24h: 118,
      replies24h: 49,
    },
  ];

  const seedRawItems: RawItem[] = [
    {
      id: "raw-seed-1",
      sourceId: "src-theblock-rss",
      sourceName: "The Block RSS",
      sourceTier: 1,
      externalId: "tb-9901",
      url: "https://www.theblock.co/",
      title: "Hyperliquid TVL crosses $4.2B milestone amid record DeFi perps volume",
      body: "On-chain data shows Hyperliquid TVL reached $4.2B today.",
      publishedAt: minsAgo(4.3),
      detectedAt: minsAgo(4),
      ingestLagSec: 18,
      matchedCoinIds: ["hyperliquid"],
      matchedKeywords: ["tvl", "defi", "perps", "hyperliquid"],
      filterStatus: "passed",
      dropReason: null,
      storyId: "story-seed-1",
    },
    {
      id: "raw-seed-2",
      sourceId: "src-coindesk-rss",
      sourceName: "CoinDesk RSS",
      sourceTier: 2,
      externalId: "cd-4412",
      url: "https://www.coindesk.com/",
      title: "Hyperliquid perpetual DEX hits $4.2 billion in total value locked",
      body: "Duplicate coverage caught by local cosine similarity (0.89).",
      publishedAt: minsAgo(3.5),
      detectedAt: minsAgo(3.2),
      ingestLagSec: 19,
      matchedCoinIds: ["hyperliquid"],
      matchedKeywords: ["dex", "tvl", "hyperliquid"],
      filterStatus: "duplicate",
      dropReason: "Merged into story-seed-1 (cosine 0.89 >= 0.80)",
      storyId: "story-seed-1",
    },
    {
      id: "raw-seed-3",
      sourceId: "src-cointelegraph-rss",
      sourceName: "Cointelegraph RSS",
      sourceTier: 2,
      externalId: "ct-8821",
      url: "https://cointelegraph.com/",
      title: "Celebrity chef launches recipe newsletter with lifestyle tips",
      body: "Irrelevant non-crypto noise dropped deterministically at $0 LLM cost.",
      publishedAt: minsAgo(7.2),
      detectedAt: minsAgo(6.9),
      ingestLagSec: 16,
      matchedCoinIds: [],
      matchedKeywords: [],
      filterStatus: "dropped_noise",
      dropReason: "No CoinGecko asset match or DEFAI Scope keyword match ($0 LLM spent)",
      storyId: null,
    },
  ];

  const seedCoins: CoinCacheEntry[] = [
    { coinId: "bitcoin", symbol: "btc", name: "Bitcoin", isTrending: true, marketCapRank: 1, updatedAt: minsAgo(30) },
    { coinId: "ethereum", symbol: "eth", name: "Ethereum", isTrending: true, marketCapRank: 2, updatedAt: minsAgo(30) },
    { coinId: "solana", symbol: "sol", name: "Solana", isTrending: true, marketCapRank: 5, updatedAt: minsAgo(30) },
    { coinId: "hyperliquid", symbol: "hype", name: "Hyperliquid", isTrending: true, marketCapRank: 22, updatedAt: minsAgo(30) },
    { coinId: "bittensor", symbol: "tao", name: "Bittensor", isTrending: true, marketCapRank: 28, updatedAt: minsAgo(30) },
    { coinId: "aave", symbol: "aave", name: "Aave", isTrending: false, marketCapRank: 31, updatedAt: minsAgo(30) },
    { coinId: "chainlink", symbol: "link", name: "Chainlink", isTrending: false, marketCapRank: 14, updatedAt: minsAgo(30) },
    { coinId: "render-token", symbol: "render", name: "Render", isTrending: false, marketCapRank: 35, updatedAt: minsAgo(30) },
    { coinId: "near", symbol: "near", name: "NEAR Protocol", isTrending: false, marketCapRank: 25, updatedAt: minsAgo(30) },
    { coinId: "ondo-finance", symbol: "ondo", name: "Ondo", isTrending: true, marketCapRank: 45, updatedAt: minsAgo(30) },
    { coinId: "pendle", symbol: "pendle", name: "Pendle", isTrending: false, marketCapRank: 75, updatedAt: minsAgo(30) },
    { coinId: "ethena", symbol: "ena", name: "Ethena", isTrending: false, marketCapRank: 52, updatedAt: minsAgo(30) },
  ];

  const seedMetrics: PipelineMetric[] = [
    { id: "m-1", stage: "ingest", durationMs: 18_000, provider: "rss+exchange", callsCount: 12, costUsd: 0, recordedAt: minsAgo(4) },
    { id: "m-2", stage: "filter", durationMs: 12, provider: "deterministic-regex+coingecko-cache", callsCount: 42, costUsd: 0, recordedAt: minsAgo(4) },
    { id: "m-3", stage: "dedupe", durationMs: 38, provider: "local-cosine", callsCount: 6, costUsd: 0, recordedAt: minsAgo(4) },
    { id: "m-4", stage: "enrich", durationMs: 310, provider: "coingecko+defillama", callsCount: 2, costUsd: 0, recordedAt: minsAgo(4) },
    { id: "m-5", stage: "graphics", durationMs: 280, provider: "satori-resvg", callsCount: 1, costUsd: 0, recordedAt: minsAgo(4) },
    { id: "m-6", stage: "draft", durationMs: 1_120, provider: "claude-haiku-4.5", callsCount: 1, costUsd: 0.0021, recordedAt: minsAgo(3) },
  ];

  return {
    sources: DEFAULT_SOURCES,
    rawItems: seedRawItems,
    stories: seedStories,
    drafts: seedDrafts,
    feedbackEvents: [],
    styleRules: DEFAULT_STYLE_RULES,
    coinCache: seedCoins,
    safetySettings: DEFAULT_SAFETY_SETTINGS,
    metrics: seedMetrics,
    outliers: getDefaultOutliers(minsAgo),
    interestTopics: getDefaultInterestTopics(),
  };
}

export function computePerformanceSummary(state: EngineState): PerformanceSummary {
  const decided = state.drafts.filter((d) =>
    ["published", "rejected"].includes(d.status)
  );
  const published = state.drafts.filter((d) => d.status === "published");
  const rejected = state.drafts.filter((d) => d.status === "rejected");
  const editedPublished = published.filter((d) => d.editedCopy && d.editedCopy !== d.originalCopy);
  const asWrittenPublished = published.length - editedPublished.length;

  const denom = Math.max(1, decided.length);
  const lags = state.rawItems.map((r) => r.ingestLagSec).sort((a, b) => a - b);
  const medianLag = lags.length > 0 ? lags[Math.floor(lags.length / 2)] : 18;

  return {
    totalPublished: published.length,
    approvedAsWrittenPct: Math.round((asWrittenPublished / denom) * 100),
    approvedAfterEditPct: Math.round((editedPublished.length / denom) * 100),
    rejectedPct: Math.round((rejected.length / denom) * 100),
    medianDetectLagSec: medianLag,
    medianPublishCycleMin: 2.4,
    byTopic: [
      { label: "AI Agents & DeFAI", posts: 19, avgMultiple: 1.52, avgViews: 31_400, confidence: "high" },
      { label: "DeFi Perps & TVL", posts: 24, avgMultiple: 1.46, avgViews: 29_800, confidence: "high" },
      { label: "Exchange Listings", posts: 22, avgMultiple: 1.38, avgViews: 26_100, confidence: "high" },
      { label: "RWA & Tokenization", posts: 15, avgMultiple: 1.31, avgViews: 22_900, confidence: "medium" },
      { label: "Bitcoin & Macro", posts: 38, avgMultiple: 1.24, avgViews: 24_500, confidence: "high" },
    ],
    byOpener: [
      { label: "BREAKING:", posts: 34, avgMultiple: 1.44, avgViews: 29_200, confidence: "high" },
      { label: "JUST IN:", posts: 41, avgMultiple: 1.29, avgViews: 24_800, confidence: "high" },
      { label: "NEW:", posts: 18, avgMultiple: 1.18, avgViews: 21_500, confidence: "medium" },
      { label: "ALERT:", posts: 9, avgMultiple: 1.51, avgViews: 33_100, confidence: "low" },
    ],
    byFormat: [
      { label: "Branded Data Card (ATH / TVL)", posts: 28, avgMultiple: 1.49, avgViews: 32_600, confidence: "high" },
      { label: "Breaking Card + Live Ticker", posts: 31, avgMultiple: 1.32, avgViews: 26_900, confidence: "high" },
      { label: "Text Only (Fast Wire)", posts: 43, avgMultiple: 0.96, avgViews: 17_400, confidence: "high" },
    ],
    bySource: [
      { label: "@TreeNewsFeed", posts: 21, avgMultiple: 1.41, avgViews: 28_700, confidence: "high" },
      { label: "Binance Announcements", posts: 16, avgMultiple: 1.39, avgViews: 27_900, confidence: "high" },
      { label: "The Block RSS", posts: 19, avgMultiple: 1.27, avgViews: 24_100, confidence: "high" },
      { label: "@DeItaone", posts: 26, avgMultiple: 1.22, avgViews: 23_400, confidence: "high" },
    ],
  };
}

export function resolveStorePath(): string {
  if (process.env.DEFAI_STORE_PATH) {
    return process.env.DEFAI_STORE_PATH;
  }
  let dir = process.cwd();
  for (let i = 0; i < 5; i++) {
    if (fs.existsSync(path.join(dir, "pnpm-workspace.yaml"))) {
      return path.join(dir, ".data", "store.json");
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return path.join(process.cwd(), ".data", "store.json");
}

export class LocalEngineStore {
  private filePath: string;

  constructor(filePath?: string) {
    this.filePath = filePath ?? resolveStorePath();
  }

  read(): EngineState {
    if (!fs.existsSync(this.filePath)) {
      const seeded = getDefaultSeedState();
      this.write(seeded);
      return seeded;
    }
    try {
      const raw = fs.readFileSync(this.filePath, "utf-8");
      const parsed = JSON.parse(raw) as Partial<EngineState>;
      const defaults = getDefaultSeedState();
      return {
        ...defaults,
        ...parsed,
        outliers: parsed.outliers ?? defaults.outliers,
        interestTopics: parsed.interestTopics ?? defaults.interestTopics,
        safetySettings: {
          ...defaults.safetySettings,
          ...(parsed.safetySettings ?? {}),
        },
      };
    } catch {
      const seeded = getDefaultSeedState();
      this.write(seeded);
      return seeded;
    }
  }

  write(state: EngineState): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(this.filePath, JSON.stringify(state, null, 2), "utf-8");
  }

  update(mutator: (state: EngineState) => void): EngineState {
    const state = this.read();
    mutator(state);
    this.write(state);
    return state;
  }
}

export const engineStore = new LocalEngineStore();
