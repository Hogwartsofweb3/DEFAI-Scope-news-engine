import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SAFETY_SETTINGS,
  DEFAULT_SOURCES,
  DEFAULT_STYLE_RULES,
  type CoinCacheEntry,
  type Draft,
  type FeedbackEvent,
  type Story,
} from "@defai/shared";
import { renderGraphicCard } from "@defai/graphics";
import {
  checkLocalDuplicate,
  deterministicPreFilter,
} from "./stage2-filter-dedupe.js";
import { evaluateFeedbackForStyleMemory } from "./style-memory.js";
import { evaluateAccountSafety } from "./stage4-dispatch.js";

const mockCoins: CoinCacheEntry[] = [
  { coinId: "bitcoin", symbol: "btc", name: "Bitcoin", isTrending: true, marketCapRank: 1, updatedAt: new Date().toISOString() },
  { coinId: "hyperliquid", symbol: "hype", name: "Hyperliquid", isTrending: true, marketCapRank: 22, updatedAt: new Date().toISOString() },
];

test("Stage 2A: Deterministic pre-filter drops irrelevant noise at $0 LLM cost", () => {
  const noise = deterministicPreFilter(
    {
      sourceId: "src-1",
      sourceName: "General RSS",
      sourceTier: 2,
      externalId: "1",
      url: "https://example.com/1",
      title: "Local bakery wins award for sourdough bread",
      body: "A small bakery won a regional prize.",
      publishedAt: new Date().toISOString(),
      detectedAt: new Date().toISOString(),
      ingestLagSec: 12,
    },
    mockCoins
  );
  assert.equal(noise.passed, false);
  assert.match(noise.dropReason ?? "", /\$0 LLM/);

  const signal = deterministicPreFilter(
    {
      sourceId: "src-1",
      sourceName: "Crypto RSS",
      sourceTier: 2,
      externalId: "2",
      url: "https://example.com/2",
      title: "Hyperliquid TVL hits $4.2B as $HYPE surges 12%",
      body: "DeFi perps volume jumped sharply.",
      publishedAt: new Date().toISOString(),
      detectedAt: new Date().toISOString(),
      ingestLagSec: 10,
    },
    mockCoins
  );
  assert.equal(signal.passed, true);
  assert.ok(signal.matchedCoinIds.includes("hyperliquid"));
  assert.ok(signal.matchedKeywords.includes("defi"));
});

test("Stage 2B: Local cosine deduplication catches near-identical breaking headlines", () => {
  const existing: Story[] = [
    {
      id: "story-1",
      canonicalTitle: "Hyperliquid TVL crosses $4.2B milestone amid record DeFi perps volume",
      summary: "Hyperliquid decentralized perpetuals hit $4.2B in TVL today.",
      category: "DeFi",
      storyType: "milestone",
      sourceCount: 1,
      sourceUrls: ["https://theblock.co/1"],
      matchedCoinIds: ["hyperliquid"],
      score: 8.8,
      urgent: true,
      status: "new",
      firstSeenAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  const dup = checkLocalDuplicate(
    "Hyperliquid TVL crosses $4.2B milestone amid record DeFi perps volume",
    "Hyperliquid decentralized perpetuals hit $4.2B TVL.",
    existing,
    0.75
  );
  assert.equal(dup.isDuplicate, true);
  assert.equal(dup.matchedStoryId, "story-1");

  const distinct = checkLocalDuplicate(
    "SEC approves new Ethereum staking ETF amendment for institutional funds",
    "Regulators sign off on staking mechanics.",
    existing,
    0.75
  );
  assert.equal(distinct.isDuplicate, false);
});

test("Closed-loop style memory promotes editor feedback into active style rules", () => {
  const fb: FeedbackEvent = {
    id: "fb-1",
    draftId: "draft-1",
    editorName: "Mhykhael",
    action: "approved_edited",
    originalText: "Hyperliquid TVL hit $4.2B today.",
    finalText: "BREAKING: Hyperliquid TVL hits $4.2B.",
    note: "Always put country flags on the right side of breaking graphics",
    promoteToRule: true,
    createdAt: new Date().toISOString(),
  };

  const { updatedRules, promotedRule } = evaluateFeedbackForStyleMemory(
    fb,
    DEFAULT_STYLE_RULES
  );
  assert.ok(promotedRule);
  assert.equal(promotedRule?.ruleType, "graphic_layout");
  assert.equal(updatedRules.length, DEFAULT_STYLE_RULES.length + 1);
});

test("Account safety enforces near-duplicate blocking and immediate vs jitter dispatch", () => {
  const baseDraft: Draft = {
    id: "d-1",
    storyId: "s-1",
    brandId: "defai-scope",
    originalCopy: "BREAKING: Bitcoin crosses $100,000 on major exchanges.",
    editedCopy: null,
    opener: "BREAKING:",
    reasoning: "test",
    score: 9,
    urgent: true,
    graphicTemplate: null,
    graphicPayload: null,
    graphicDataUrl: null,
    marketSnapshots: [],
    sourceUrls: [],
    llmModel: "claude-haiku-4.5",
    llmCostUsd: 0.002,
    status: "published",
    rejectionReason: null,
    dispatchMode: "immediate",
    scheduledFor: null,
    xPostId: "123",
    createdAt: new Date().toISOString(),
    approvedAt: new Date().toISOString(),
    publishedAt: new Date().toISOString(),
  };

  const nearDupDraft: Draft = {
    ...baseDraft,
    id: "d-2",
    storyId: "s-2",
    status: "queued",
    publishedAt: null,
  };

  const blocked = evaluateAccountSafety(
    nearDupDraft,
    [baseDraft],
    DEFAULT_SAFETY_SETTINGS,
    "immediate"
  );
  assert.equal(blocked.allowed, false);
  assert.match(blocked.reason ?? "", /near-duplicate/i);

  const uniqueDraft: Draft = {
    ...baseDraft,
    id: "d-3",
    storyId: "s-3",
    originalCopy: "JUST IN: Solana validators approve Alpenglow upgrade for 150ms finality.",
    status: "queued",
    publishedAt: null,
  };

  const immediate = evaluateAccountSafety(
    uniqueDraft,
    [baseDraft],
    DEFAULT_SAFETY_SETTINGS,
    "immediate"
  );
  assert.equal(immediate.allowed, true);
  assert.equal(immediate.jitterDelaySec, 0);

  const jitter = evaluateAccountSafety(
    uniqueDraft,
    [baseDraft],
    DEFAULT_SAFETY_SETTINGS,
    "jitter"
  );
  assert.equal(jitter.allowed, true);
  assert.ok(jitter.jitterDelaySec >= DEFAULT_SAFETY_SETTINGS.jitterMinSec);
});

test("Satori graphics engine renders branded DEFAI Scope ATH Tier List PNG", async () => {
  const result = await renderGraphicCard("ath-tier-list", {
    title: "Tier List: Distance From All-Time High",
    subtitle: "Live CoinGecko /coins/markets verification",
    timestampLabel: "LIVE TEST",
    items: [
      { symbol: "BTC", name: "Bitcoin", currentPrice: 56500, ath: 126000, athChangePct: -55.2, marketCap: 1.12e12 },
      { symbol: "HYPE", name: "Hyperliquid", currentPrice: 28.4, ath: 35.02, athChangePct: -18.9, marketCap: 9.4e9 },
    ],
  });
  assert.equal(result.width, 1200);
  assert.equal(result.height, 675);
  assert.ok(result.pngBuffer.length > 5000);
  assert.ok(result.dataUrl.startsWith("data:image/png;base64,"));
});

test("Curated source registry contains all 104 confirmed sources with zero duplicates", () => {
  assert.equal(DEFAULT_SOURCES.length, 104);
  const uniqueKeys = new Set(
    DEFAULT_SOURCES.map((s) => `${s.type}:${s.urlOrHandle.toLowerCase()}`)
  );
  assert.equal(uniqueKeys.size, 104);
  assert.ok(DEFAULT_SOURCES.some((s) => s.urlOrHandle === "DemzDeliver"));
  assert.ok(DEFAULT_SOURCES.some((s) => s.urlOrHandle === "gurgavin"));
  assert.ok(DEFAULT_SOURCES.some((s) => s.urlOrHandle === "https://ground.news/rss"));
  assert.ok(DEFAULT_SOURCES.some((s) => s.urlOrHandle === "https://www.ft.com/rss/home"));
});
