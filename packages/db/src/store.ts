import fs from "node:fs";
import path from "node:path";
import {
  DEFAULT_SAFETY_SETTINGS,
  DEFAULT_SOURCES,
  DEFAULT_STYLE_RULES,
  type CoinCacheEntry,
  type Draft,
  type FeedbackEvent,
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
      status: "drafted",
      firstSeenAt: minsAgo(22),
      updatedAt: minsAgo(21),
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
      body: "Duplicate coverage caught by local MiniLM cosine similarity (0.89).",
      publishedAt: minsAgo(3.5),
      detectedAt: minsAgo(3.2),
      ingestLagSec: 19,
      matchedCoinIds: ["hyperliquid"],
      matchedKeywords: ["dex", "tvl", "hyperliquid"],
      filterStatus: "duplicate",
      dropReason: "Merged into story-seed-1 (MiniLM cosine 0.89 >= 0.80)",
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
    { id: "m-3", stage: "dedupe", durationMs: 38, provider: "local-minilm", callsCount: 6, costUsd: 0, recordedAt: minsAgo(4) },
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
  };
}

/**
 * Resolve the shared `.data/store.json` path at the monorepo root so both
 * `apps/worker` and `apps/web` read and write the exact same local state.
 */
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
      return JSON.parse(raw) as EngineState;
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
