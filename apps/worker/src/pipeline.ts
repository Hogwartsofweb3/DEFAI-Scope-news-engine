import crypto from "node:crypto";
import { engineStore } from "@defai/db";
import type { Draft, RawItem, Story } from "@defai/shared";
import { buildRawItemRecord, ingestFromSources } from "./stage1-ingest.js";
import { checkLocalDuplicate, deterministicPreFilter } from "./stage2-filter-dedupe.js";
import { enrichAndRenderStory, refreshCoinGeckoCache } from "./stage3-enrich.js";
import { generateDraftCopy } from "./stage4-draft.js";
import { sendTelegramDraftAlert } from "./stage4-dispatch.js";

export interface CycleSummary {
  ingested: number;
  droppedNoise: number;
  mergedDuplicates: number;
  newStories: number;
  newDrafts: number;
  readCostUsd: number;
  llmCostUsd: number;
  durationMs: number;
}

/**
 * Execute one full 4-stage pipeline cycle:
 * Stage 1: Sub-30s multi-source ingestion
 * Stage 2: Deterministic CoinGecko + Keyword pre-filter + Local 6h cosine dedupe ($0 LLM)
 * Stage 3: Live CoinGecko/DeFiLlama enrichment + Satori PNG rendering
 * Stage 4: Closed-loop style drafting + Telegram alert
 */
export async function runPipelineCycle(): Promise<CycleSummary> {
  const cycleStart = Date.now();
  const state = engineStore.read();

  // Refresh CoinGecko cache if stale (>24h)
  const cacheNewest = state.coinCache[0]?.updatedAt
    ? new Date(state.coinCache[0].updatedAt).getTime()
    : 0;
  if (Date.now() - cacheNewest > 24 * 60 * 60 * 1000) {
    try {
      const freshCoins = await refreshCoinGeckoCache();
      if (freshCoins.length > 0) {
        engineStore.update((s) => {
          s.coinCache = freshCoins;
        });
      }
    } catch {
      // Keep existing cache on network error
    }
  }

  const current = engineStore.read();
  const existingIds = new Set(current.rawItems.map((r) => r.externalId));

  // Stage 1: Ingest
  const ingestStart = Date.now();
  const { candidates, readCostUsd, sourceErrors } = await ingestFromSources(
    current.sources,
    existingIds,
    current.safetySettings
  );
  const ingestMs = Date.now() - ingestStart;

  let droppedNoise = 0;
  let mergedDuplicates = 0;
  let newStories = 0;
  let newDrafts = 0;
  let llmCostUsd = 0;

  const workingStories = [...current.stories];
  const addedRawItems: RawItem[] = [];
  const addedStories: Story[] = [];
  const addedDrafts: Draft[] = [];

  for (const candidate of candidates.slice(0, 30)) {
    // Stage 2A: Deterministic Pre-Filter ($0 LLM)
    const filter = deterministicPreFilter(candidate, current.coinCache);
    if (!filter.passed) {
      droppedNoise += 1;
      addedRawItems.push(
        buildRawItemRecord(candidate, {
          matchedCoinIds: [],
          matchedKeywords: [],
          filterStatus: "dropped_noise",
          dropReason: filter.dropReason,
          storyId: null,
        })
      );
      continue;
    }

    // Stage 2B: Local Cosine Deduplication ($0 LLM)
    const dedupe = checkLocalDuplicate(
      candidate.title,
      candidate.body,
      workingStories,
      current.safetySettings.nearDuplicateThreshold
    );

    if (dedupe.isDuplicate && dedupe.matchedStoryId) {
      mergedDuplicates += 1;
      const existingStory = workingStories.find((s) => s.id === dedupe.matchedStoryId);
      if (existingStory) {
        existingStory.sourceCount += 1;
        if (!existingStory.sourceUrls.includes(candidate.url)) {
          existingStory.sourceUrls.push(candidate.url);
        }
        existingStory.updatedAt = new Date().toISOString();
      }
      addedRawItems.push(
        buildRawItemRecord(candidate, {
          matchedCoinIds: filter.matchedCoinIds,
          matchedKeywords: filter.matchedKeywords,
          filterStatus: "duplicate",
          dropReason: `Merged into ${dedupe.matchedStoryId} (cosine ${dedupe.similarity})`,
          storyId: dedupe.matchedStoryId,
        })
      );
      continue;
    }

    // Create new Story
    const isUrgent =
      candidate.sourceTier === 1 ||
      /\b(breaking|just in|exploit|hack|listing|sec|fed|ath|liquidat)/i.test(candidate.title);
    const storyScore = Math.min(
      9.8,
      6.2 +
        (candidate.sourceTier === 1 ? 1.4 : 0.6) +
        Math.min(1.5, filter.matchedCoinIds.length * 0.6) +
        (isUrgent ? 0.8 : 0)
    );

    const story: Story = {
      id: `story-${crypto.randomUUID().slice(0, 10)}`,
      canonicalTitle: candidate.title,
      summary: candidate.body.slice(0, 300) || candidate.title,
      category: filter.matchedKeywords.some((k) => k.includes("ai"))
        ? "AI Agents"
        : filter.matchedKeywords.some((k) => ["defi", "tvl", "dex", "perps"].includes(k))
          ? "DeFi"
          : "Markets",
      storyType: /\blisting|delisting\b/i.test(candidate.title)
        ? "listing"
        : /\btvl|milestone\b/i.test(candidate.title)
          ? "milestone"
          : "breaking",
      sourceCount: 1,
      sourceUrls: [candidate.url],
      matchedCoinIds: filter.matchedCoinIds,
      score: Number(storyScore.toFixed(1)),
      urgent: isUrgent,
      status: "new",
      embedding: dedupe.embedding,
      firstSeenAt: candidate.detectedAt,
      updatedAt: candidate.detectedAt,
    };

    workingStories.unshift(story);
    addedStories.push(story);
    newStories += 1;

    addedRawItems.push(
      buildRawItemRecord(candidate, {
        matchedCoinIds: filter.matchedCoinIds,
        matchedKeywords: filter.matchedKeywords,
        filterStatus: "passed",
        dropReason: null,
        storyId: story.id,
      })
    );

    // Stage 3 & 4: Only enrich & draft top high-conviction stories (cap 3 per cycle)
    if (story.score >= 7.2 && addedDrafts.length < 3) {
      const enriched = await enrichAndRenderStory(story);
      const drafted = await generateDraftCopy(
        story,
        enriched.snapshots,
        current.styleRules,
        current.safetySettings
      );
      llmCostUsd += drafted.costUsd;

      const draft: Draft = {
        id: `draft-${crypto.randomUUID().slice(0, 10)}`,
        storyId: story.id,
        brandId: "defai-scope",
        originalCopy: drafted.copy,
        editedCopy: null,
        opener: drafted.opener,
        reasoning: drafted.reasoning,
        score: story.score,
        urgent: story.urgent,
        graphicTemplate: enriched.template,
        graphicPayload: enriched.graphicPayload,
        graphicDataUrl: enriched.graphicDataUrl,
        marketSnapshots: enriched.snapshots,
        sourceUrls: story.sourceUrls,
        llmModel: drafted.model,
        llmCostUsd: drafted.costUsd,
        status: "queued",
        rejectionReason: null,
        dispatchMode: story.urgent ? "immediate" : "jitter",
        scheduledFor: null,
        xPostId: null,
        createdAt: new Date().toISOString(),
        approvedAt: null,
        publishedAt: null,
      };

      story.status = "drafted";
      addedDrafts.push(draft);
      newDrafts += 1;

      if (current.safetySettings.telegramAlertsEnabled) {
        await sendTelegramDraftAlert(draft).catch(() => null);
      }
    }
  }

  // Persist cycle updates atomically
  engineStore.update((s) => {
    for (const err of sourceErrors) {
      const src = s.sources.find((x) => x.id === err.sourceId);
      if (src) {
        src.errorCount += 1;
        src.lastError = err.error;
      }
    }

    s.rawItems = [...addedRawItems, ...s.rawItems].slice(0, 250);
    s.stories = [...addedStories, ...s.stories].slice(0, 250);
    s.drafts = [...addedDrafts, ...s.drafts].slice(0, 150);

    s.safetySettings.readSpendTodayUsd = Number(
      (s.safetySettings.readSpendTodayUsd + readCostUsd).toFixed(5)
    );
    s.safetySettings.llmSpendTodayUsd = Number(
      (s.safetySettings.llmSpendTodayUsd + llmCostUsd).toFixed(5)
    );
    s.safetySettings.updatedAt = new Date().toISOString();

    s.metrics.unshift({
      id: `m-${crypto.randomUUID().slice(0, 8)}`,
      stage: "ingest",
      durationMs: ingestMs,
      provider: "multi-source",
      callsCount: candidates.length,
      costUsd: readCostUsd,
      recordedAt: new Date().toISOString(),
    });
    s.metrics = s.metrics.slice(0, 200);
  });

  return {
    ingested: candidates.length,
    droppedNoise,
    mergedDuplicates,
    newStories,
    newDrafts,
    readCostUsd,
    llmCostUsd,
    durationMs: Date.now() - cycleStart,
  };
}
