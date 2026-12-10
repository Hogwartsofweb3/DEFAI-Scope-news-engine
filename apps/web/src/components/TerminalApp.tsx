"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  Flame,
  Image as ImageIcon,
  Layers,
  Network,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
  XCircle,
  Zap,
} from "lucide-react";
import {
  DEFAI_KEYWORDS,
  type Draft,
  type GraphicTemplateId,
  type InterestTopicNode,
  type OutlierAlert,
  type PerformanceSummary,
  type RawItem,
  type SafetySettings,
  type Source,
  type SourceTier,
  type SourceType,
  type StyleRule,
  type StyleRuleType,
} from "@defai/shared";

type TabId =
  | "queue"
  | "stream"
  | "outliers"
  | "performance"
  | "interests"
  | "graphics"
  | "sources"
  | "settings";

interface TerminalState {
  sources: Source[];
  rawItems: RawItem[];
  drafts: Draft[];
  styleRules: StyleRule[];
  safetySettings: SafetySettings;
  outliers: OutlierAlert[];
  interestTopics: InterestTopicNode[];
  performance: PerformanceSummary;
  stats: {
    waitingDrafts: number;
    urgentDrafts: number;
    publishedDrafts: number;
    droppedNoiseCount: number;
    dedupedCount: number;
    activeSources: number;
    totalSources: number;
    cachedCoins: number;
    activeStyleRules: number;
    outlierCount: number;
  };
}

const DEFAULT_ATH_ITEMS = [
  { symbol: "HYPE", name: "Hyperliquid", currentPrice: 28.4, ath: 35.02, athChangePct: -18.9, marketCap: 9.4e9 },
  { symbol: "TAO", name: "Bittensor", currentPrice: 542.1, ath: 757.6, athChangePct: -28.4, marketCap: 4.0e9 },
  { symbol: "BTC", name: "Bitcoin", currentPrice: 56500, ath: 126000, athChangePct: -55.2, marketCap: 1.12e12 },
  { symbol: "SOL", name: "Solana", currentPrice: 142.3, ath: 293.3, athChangePct: -51.5, marketCap: 68.5e9 },
  { symbol: "ETH", name: "Ethereum", currentPrice: 2410, ath: 4878, athChangePct: -50.6, marketCap: 290e9 },
  { symbol: "AAVE", name: "Aave", currentPrice: 198.4, ath: 661.7, athChangePct: -70.0, marketCap: 3.0e9 },
  { symbol: "LINK", name: "Chainlink", currentPrice: 14.8, ath: 52.7, athChangePct: -71.9, marketCap: 9.2e9 },
  { symbol: "NEAR", name: "NEAR", currentPrice: 3.85, ath: 20.44, athChangePct: -81.2, marketCap: 4.5e9 },
];

export function TerminalApp() {
  const [tab, setTab] = useState<TabId>("queue");
  const [data, setData] = useState<TerminalState | null>(null);
  const [selectedDraftId, setSelectedDraftId] = useState<string | null>(null);
  const [editorText, setEditorText] = useState("");
  const [feedbackNote, setFeedbackNote] = useState("");
  const [promoteToRule, setPromoteToRule] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [draftPreviewUrl, setDraftPreviewUrl] = useState<string | null>(null);

  // Auto-Graphics Studio
  const [studioTemplate, setStudioTemplate] = useState<GraphicTemplateId>("ath-tier-list");
  const [studioTitle, setStudioTitle] = useState("Tier List: Distance From All-Time High");
  const [studioSubtitle, setStudioSubtitle] = useState(
    "Major DeFi, AI & L1 assets ranked by live drawdown from CoinGecko ATH"
  );
  const [studioHeadline, setStudioHeadline] = useState(
    "Hyperliquid TVL crosses $4.20B as DeFi perps volume hits record weekly high"
  );
  const [studioOpener, setStudioOpener] = useState("BREAKING");
  const [studioCoinIds, setStudioCoinIds] = useState(
    "bitcoin,ethereum,solana,hyperliquid,bittensor,aave,chainlink,near,render-token"
  );
  const [studioPngUrl, setStudioPngUrl] = useState<string | null>(null);
  const [studioRenderMs, setStudioRenderMs] = useState<number | null>(null);

  // Sources (supports 150-250+ sources with search, filter, and bulk import)
  const [sourceQuery, setSourceQuery] = useState("");
  const [sourceTypeFilter, setSourceTypeFilter] = useState<"all" | SourceType>("all");
  const [bulkText, setBulkText] = useState("");
  const [bulkTier, setBulkTier] = useState<SourceTier>(2);
  const [newSourceName, setNewSourceName] = useState("");
  const [newSourceType, setNewSourceType] = useState<SourceType>("rss");
  const [newSourceUrl, setNewSourceUrl] = useState("");
  const [newSourceTier, setNewSourceTier] = useState<SourceTier>(2);

  // Interest Graph filter
  const [interestFilter, setInterestFilter] = useState<"all" | "core" | "related" | "emerging">("all");

  // Style rules
  const [newRuleType, setNewRuleType] = useState<StyleRuleType>("tone");
  const [newRuleInstruction, setNewRuleInstruction] = useState("");

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const loadState = useCallback(async () => {
    const res = await fetch("/api/state", { cache: "no-store" });
    if (!res.ok) return;
    const json = (await res.json()) as TerminalState;
    setData(json);
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

  const queuedDrafts = data?.drafts.filter((d) => d.status === "queued") ?? [];
  const activeDraft =
    queuedDrafts.find((d) => d.id === selectedDraftId) ?? queuedDrafts[0] ?? null;

  useEffect(() => {
    if (!activeDraft) {
      setEditorText("");
      setDraftPreviewUrl(null);
      return;
    }
    setEditorText(activeDraft.editedCopy ?? activeDraft.originalCopy);
    if (activeDraft.graphicDataUrl) {
      setDraftPreviewUrl(activeDraft.graphicDataUrl);
    } else if (activeDraft.graphicTemplate && activeDraft.graphicPayload) {
      fetch("/api/graphics/render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          template: activeDraft.graphicTemplate,
          payload: activeDraft.graphicPayload,
        }),
      })
        .then((r) => r.json())
        .then((j) => {
          if (j.ok && j.dataUrl) setDraftPreviewUrl(j.dataUrl);
        })
        .catch(() => null);
    } else {
      setDraftPreviewUrl(null);
    }
  }, [activeDraft?.id]);

  const filteredSources = useMemo(() => {
    const all = data?.sources ?? [];
    const q = sourceQuery.trim().toLowerCase();
    return all.filter((s) => {
      if (sourceTypeFilter !== "all" && s.type !== sourceTypeFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.urlOrHandle.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
  }, [data?.sources, sourceQuery, sourceTypeFilter]);

  const filteredTopics = useMemo(() => {
    const all = data?.interestTopics ?? [];
    if (interestFilter === "all") return all;
    return all.filter((t) => t.part === interestFilter);
  }, [data?.interestTopics, interestFilter]);

  const handleRunCycle = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/pipeline/run", { method: "POST" });
      const json = await res.json();
      if (json.ok) {
        const s = json.summary;
        notify(
          `Cycle complete (${s.durationMs}ms): ${s.ingested} ingested · ${s.droppedNoise} noise dropped ($0 LLM) · ${s.mergedDuplicates} dupes merged · ${s.newDrafts} new drafts`
        );
        await loadState();
      } else {
        notify(`Cycle error: ${json.error}`);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDraftAction = async (
    action: "approve_immediate" | "approve_jitter" | "reject"
  ) => {
    if (!activeDraft) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/drafts/${activeDraft.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          editedCopy: editorText,
          note: feedbackNote,
          rejectionReason: action === "reject" ? feedbackNote || "Rejected by editor" : undefined,
          promoteToRule,
          editorName: "Mhykhael",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(`Safety block: ${json.error}`);
        return;
      }
      const ruleMsg = json.promotedRule
        ? ` · Style Rule updated: "${json.promotedRule.instruction.slice(0, 48)}..."`
        : "";
      notify(
        action === "reject"
          ? `Draft rejected & logged${ruleMsg}`
          : `${json.dryRun ? "[DRY-RUN] " : ""}Dispatched (${action === "approve_immediate" ? "0s immediate" : `${json.jitterDelaySec}s jitter`})${ruleMsg}`
      );
      setFeedbackNote("");
      setPromoteToRule(false);
      await loadState();
    } finally {
      setBusy(false);
    }
  };

  const handleRenderStudio = async (fetchLiveCoinGecko: boolean) => {
    setBusy(true);
    try {
      let payload: Record<string, unknown> = {};
      if (studioTemplate === "ath-tier-list") {
        payload = {
          title: studioTitle,
          subtitle: studioSubtitle,
          timestampLabel: `${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC · LIVE`,
          items: DEFAULT_ATH_ITEMS,
        };
      } else if (studioTemplate === "breaking-headline") {
        payload = {
          opener: studioOpener,
          headline: studioHeadline,
          subline: "Verified live via CoinGecko & DeFiLlama telemetry",
          category: "DeFi & AI",
          timestampLabel: `${new Date().toISOString().slice(11, 16)} UTC · LIVE`,
          ticker: { symbol: "HYPE", price: 28.4, change24h: 9.2, marketCap: 9.4e9 },
        };
      } else if (studioTemplate === "sector-movers") {
        payload = {
          title: "AI Agents & DeFAI Sector Surge (24h)",
          sectorName: "AI Agents",
          sectorChange24h: 11.2,
          timestampLabel: `${new Date().toISOString().slice(11, 16)} UTC · LIVE`,
          movers: [
            { symbol: "TAO", name: "Bittensor", price: 542.1, change24h: 14.6, volume24h: 385e6 },
            { symbol: "VIRTUAL", name: "Virtuals", price: 2.31, change24h: 12.8, volume24h: 198e6 },
            { symbol: "RENDER", name: "Render", price: 8.94, change24h: 9.4, volume24h: 290e6 },
            { symbol: "NEAR", name: "NEAR Protocol", price: 6.42, change24h: 7.1, volume24h: 510e6 },
            { symbol: "FET", name: "ASI Alliance", price: 1.88, change24h: 6.3, volume24h: 215e6 },
          ],
        };
      } else {
        payload = {
          protocolName: "Hyperliquid",
          chain: "HyperEVM / L1",
          headline: studioHeadline,
          tvlUsd: 4.2e9,
          tvlChange24h: 8.4,
          fees24hUsd: 3.42e6,
          tokenSymbol: "HYPE",
          tokenPrice: 28.4,
          tokenChange24h: 9.2,
          timestampLabel: `${new Date().toISOString().slice(11, 16)} UTC · DEFILLAMA`,
        };
      }

      const res = await fetch("/api/graphics/render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          template: studioTemplate,
          payload,
          fetchLiveCoinGecko,
          coinIds: studioCoinIds
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      const json = await res.json();
      if (json.ok) {
        setStudioPngUrl(json.dataUrl);
        setStudioRenderMs(json.renderMs);
        notify(`Rendered 1200x675 Cream PNG in ${json.renderMs}ms`);
      } else {
        notify(`Render failed: ${json.error}`);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleToggleSource = async (id: string) => {
    await fetch("/api/sources", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle", id }),
    });
    await loadState();
  };

  const handleAddSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSourceName.trim() || !newSourceUrl.trim()) return;
    await fetch("/api/sources", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add",
        source: {
          name: newSourceName,
          type: newSourceType,
          urlOrHandle: newSourceUrl,
          tier: newSourceTier,
          category: "DeFi & AI",
        },
      }),
    });
    setNewSourceName("");
    setNewSourceUrl("");
    notify("Source added to live ingestion loop");
    await loadState();
  };

  const handleBulkImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkText.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/sources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "bulk_import",
          rawList: bulkText,
          defaultTier: bulkTier,
          defaultCategory: "Watchlist",
        }),
      });
      const json = await res.json();
      if (json.ok) {
        notify(`Bulk import complete: ${json.added} added, ${json.skipped} duplicates skipped`);
        setBulkText("");
        await loadState();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateSafety = async (patch: Partial<SafetySettings>) => {
    await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_safety", safety: patch }),
    });
    notify("Safety settings saved");
    await loadState();
  };

  const handleToggleRule = async (ruleId: string) => {
    await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_rule", ruleId }),
    });
    await loadState();
  };

  const handleDeleteRule = async (ruleId: string) => {
    await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete_rule", ruleId }),
    });
    await loadState();
  };

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRuleInstruction.trim()) return;
    await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add_rule",
        rule: { ruleType: newRuleType, instruction: newRuleInstruction },
      }),
    });
    setNewRuleInstruction("");
    notify("New style rule added to live drafting prompt");
    await loadState();
  };

  const tabs: Array<{ id: TabId; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: "queue", label: "Queue", icon: <Layers className="w-4 h-4" />, badge: data?.stats.waitingDrafts },
    { id: "stream", label: "Live Stream", icon: <Radio className="w-4 h-4" /> },
    { id: "outliers", label: "Outliers", icon: <TrendingUp className="w-4 h-4" />, badge: data?.stats.outlierCount },
    { id: "performance", label: "Performance", icon: <BarChart3 className="w-4 h-4" /> },
    { id: "interests", label: "Interest Graph", icon: <Network className="w-4 h-4" /> },
    { id: "graphics", label: "Graphics Studio", icon: <ImageIcon className="w-4 h-4" /> },
    { id: "sources", label: "Sources", icon: <Activity className="w-4 h-4" />, badge: data?.stats.activeSources },
    { id: "settings", label: "Settings", icon: <Shield className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#faf7f2] text-[#1a1917]">
      {/* Warm Cream Editorial Header */}
      <header className="sticky top-0 z-30 border-b border-[#e5ddd0] bg-[#ffffff]/95 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#1a1917] text-[#faf7f2] font-mono-num font-bold text-base flex items-center justify-center">
              DS
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold tracking-wide text-sm text-[#1a1917]">
                  DEFAI SCOPE NEWS ENGINE
                </span>
                <span className="text-[11px] font-mono-num px-2 py-0.5 rounded-full bg-[#f3ede2] border border-[#e5ddd0] text-[#57524a]">
                  @defaiscope · Lean v1
                </span>
              </div>
              <p className="text-[11px] font-mono-num text-[#847d73]">
                {data
                  ? `${data.stats.waitingDrafts} waiting · ${data.stats.urgentDrafts} urgent · ${data.stats.activeSources}/${data.stats.totalSources} sources · ${data.stats.cachedCoins} CoinGecko assets`
                  : "Loading engine telemetry..."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-2 text-xs font-mono-num px-3 py-1.5 rounded-lg bg-[#faf7f2] border border-[#e5ddd0]">
              <span
                className={`w-2 h-2 rounded-full ${
                  data?.safetySettings.livePostingEnabled
                    ? "bg-[#15803d] animate-pulse"
                    : "bg-[#b45309]"
                }`}
              />
              <span className="text-[#57524a]">
                {data?.safetySettings.livePostingEnabled ? "LIVE X POSTING" : "SAFE DRY-RUN"}
              </span>
              <span className="text-[#c8bcae]">|</span>
              <span className="text-[#1a1917] font-semibold">
                LLM ${(data?.safetySettings.llmSpendTodayUsd ?? 0).toFixed(3)} / $
                {(data?.safetySettings.dailyLlmBudgetUsd ?? 2).toFixed(2)}
              </span>
            </div>

            <button
              onClick={handleRunCycle}
              disabled={busy}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1a1917] hover:bg-[#33302c] text-[#faf7f2] font-semibold text-xs transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`} />
              Run Ingest Cycle
            </button>
          </div>
        </div>

        {/* 8-Tab Navigation Bar */}
        <div className="max-w-[1440px] mx-auto px-5 flex items-center gap-1 overflow-x-auto">
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border-b-2 transition whitespace-nowrap cursor-pointer ${
                  active
                    ? "border-[#1a1917] text-[#1a1917]"
                    : "border-transparent text-[#847d73] hover:text-[#1a1917]"
                }`}
              >
                {t.icon}
                {t.label}
                {t.badge !== undefined && (
                  <span
                    className={`font-mono-num text-[10px] px-1.5 py-0.5 rounded-full ${
                      active
                        ? "bg-[#1a1917] text-[#faf7f2]"
                        : "bg-[#f3ede2] text-[#57524a]"
                    }`}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md px-4 py-3 rounded-xl bg-[#1a1917] text-[#faf7f2] text-xs font-mono-num shadow-xl">
          {toast}
        </div>
      )}

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-5 py-6">
        {/* ======================== TAB 1: QUEUE ======================== */}
        {tab === "queue" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">Editorial Queue ({queuedDrafts.length})</h2>
                <span className="text-[11px] font-mono-num text-[#847d73]">
                  Target: &lt;60s approval
                </span>
              </div>

              {queuedDrafts.length === 0 ? (
                <div className="p-6 rounded-xl bg-white border border-[#e5ddd0] text-center text-xs text-[#847d73]">
                  Queue is clear! Click <strong className="text-[#1a1917]">Run Ingest Cycle</strong> to pull fresh breaking stories.
                </div>
              ) : (
                queuedDrafts.map((d) => {
                  const selected = d.id === activeDraft?.id;
                  return (
                    <button
                      key={d.id}
                      onClick={() => setSelectedDraftId(d.id)}
                      className={`w-full text-left p-4 rounded-xl border transition cursor-pointer ${
                        selected
                          ? "bg-white border-[#1a1917] shadow-sm"
                          : "bg-white/80 border-[#e5ddd0] hover:bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-1.5">
                          {d.urgent && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-mono-num font-bold px-2 py-0.5 rounded bg-[#fee2e2] text-[#dc2626]">
                              <Flame className="w-3 h-3" /> URGENT
                            </span>
                          )}
                          <span className="text-[10px] font-mono-num px-2 py-0.5 rounded bg-[#f3ede2] text-[#1a1917] font-semibold">
                            SCORE {d.score.toFixed(1)}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono-num text-[#847d73]">
                          ${d.llmCostUsd.toFixed(4)}
                        </span>
                      </div>
                      <p className="text-xs text-[#1a1917] line-clamp-3 leading-relaxed">
                        {d.editedCopy ?? d.originalCopy}
                      </p>
                      {d.marketSnapshots.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2.5">
                          {d.marketSnapshots.map((m) => (
                            <span
                              key={m.id}
                              className="text-[10px] font-mono-num px-2 py-0.5 rounded bg-[#faf7f2] border border-[#e5ddd0] text-[#57524a]"
                            >
                              ${m.symbol} ${m.currentPrice.toLocaleString()}{" "}
                              <span
                                className={
                                  m.change24h >= 0
                                    ? "text-[#15803d] font-semibold"
                                    : "text-[#dc2626] font-semibold"
                                }
                              >
                                {m.change24h >= 0 ? "+" : ""}
                                {m.change24h.toFixed(1)}%
                              </span>
                            </span>
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })
              )}
            </div>

            <div className="lg:col-span-8">
              {activeDraft ? (
                <div className="p-5 rounded-2xl bg-white border border-[#e5ddd0] shadow-xs space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold">DEFAI Scope</span>
                        <span className="text-xs font-mono-num text-[#847d73]">@defaiscope</span>
                        <span className="text-[10px] font-mono-num px-2 py-0.5 rounded bg-[#f3ede2] text-[#57524a]">
                          {activeDraft.llmModel}
                        </span>
                      </div>
                      <p className="text-xs text-[#57524a] mt-1">{activeDraft.reasoning}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleDraftAction("approve_immediate")}
                        disabled={busy}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1a1917] hover:bg-[#33302c] text-[#faf7f2] font-bold text-xs transition cursor-pointer"
                      >
                        <Zap className="w-3.5 h-3.5" /> Publish Now
                      </button>
                      <button
                        onClick={() => handleDraftAction("approve_jitter")}
                        disabled={busy}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#f3ede2] hover:bg-[#e5ddd0] border border-[#d6ccbe] text-[#1a1917] font-semibold text-xs transition cursor-pointer"
                      >
                        <Clock className="w-3.5 h-3.5" /> Publish + Jitter
                      </button>
                      <button
                        onClick={() => handleDraftAction("reject")}
                        disabled={busy}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#fee2e2] hover:bg-[#fecaca] text-[#dc2626] font-semibold text-xs transition cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <label className="text-[11px] font-mono-num uppercase tracking-wider text-[#847d73]">
                        X Post Copy (Live Editable)
                      </label>
                      <span
                        className={`text-[11px] font-mono-num ${
                          editorText.length > 280 ? "text-[#dc2626]" : "text-[#847d73]"
                        }`}
                      >
                        {editorText.length} / 280 chars
                      </span>
                    </div>
                    <textarea
                      value={editorText}
                      onChange={(e) => setEditorText(e.target.value)}
                      rows={4}
                      className="w-full rounded-xl bg-[#faf7f2] border border-[#e5ddd0] focus:border-[#1a1917] focus:outline-none p-3.5 text-sm text-[#1a1917] leading-relaxed"
                    />
                  </div>

                  {draftPreviewUrl && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-mono-num uppercase tracking-wider text-[#847d73]">
                          Auto-Rendered Editorial Graphic ({activeDraft.graphicTemplate})
                        </span>
                        <a
                          href={draftPreviewUrl}
                          download={`defai-scope-${activeDraft.id}.png`}
                          className="inline-flex items-center gap-1 text-[11px] font-mono-num text-[#1a1917] font-semibold hover:underline"
                        >
                          <Download className="w-3 h-3" /> Download PNG
                        </a>
                      </div>
                      <img
                        src={draftPreviewUrl}
                        alt="DEFAI Scope Branded Graphic"
                        className="w-full rounded-xl border border-[#e5ddd0]"
                      />
                    </div>
                  )}

                  <div className="p-4 rounded-xl bg-[#faf7f2] border border-[#e5ddd0] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#1a1917] flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#b45309]" />
                        Closed-Loop Style Memory Note
                      </span>
                      <label className="flex items-center gap-2 text-xs text-[#57524a] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={promoteToRule}
                          onChange={(e) => setPromoteToRule(e.target.checked)}
                          className="accent-[#1a1917]"
                        />
                        Auto-promote to active Style Rule
                      </label>
                    </div>
                    <input
                      type="text"
                      value={feedbackNote}
                      onChange={(e) => setFeedbackNote(e.target.value)}
                      placeholder="e.g. Keep TVL headlines under 180 chars and lead with exact $ figure..."
                      className="w-full rounded-lg bg-white border border-[#e5ddd0] px-3 py-2 text-xs text-[#1a1917] focus:border-[#1a1917] focus:outline-none"
                    />
                  </div>
                </div>
              ) : (
                <div className="p-10 rounded-2xl bg-white border border-[#e5ddd0] text-center text-sm text-[#847d73]">
                  Select a draft on the left or run an ingest cycle.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ======================== TAB 2: LIVE STREAM ======================== */}
        {tab === "stream" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="p-4 rounded-xl bg-white border border-[#e5ddd0]">
                <div className="text-[11px] font-mono-num text-[#847d73]">RAW ITEMS</div>
                <div className="text-2xl font-mono-num font-bold mt-1">{data?.rawItems.length ?? 0}</div>
              </div>
              <div className="p-4 rounded-xl bg-white border border-[#e5ddd0]">
                <div className="text-[11px] font-mono-num text-[#847d73]">DROPPED AT $0 LLM</div>
                <div className="text-2xl font-mono-num font-bold text-[#15803d] mt-1">
                  {data?.stats.droppedNoiseCount ?? 0}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-white border border-[#e5ddd0]">
                <div className="text-[11px] font-mono-num text-[#847d73]">LOCAL DEDUPED</div>
                <div className="text-2xl font-mono-num font-bold text-[#b45309] mt-1">
                  {data?.stats.dedupedCount ?? 0}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-white border border-[#e5ddd0]">
                <div className="text-[11px] font-mono-num text-[#847d73]">DETECTION SLA</div>
                <div className="text-2xl font-mono-num font-bold mt-1">&lt; 30s</div>
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-[#e5ddd0] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#e5ddd0] flex items-center justify-between">
                <span className="text-xs font-bold">Real-Time Firehose (Unclustered Ingestion Log)</span>
                <span className="text-[11px] font-mono-num text-[#847d73]">
                  Stage 1 → Stage 2 Deterministic Filter
                </span>
              </div>
              <div className="divide-y divide-[#f0e9dd]">
                {(data?.rawItems ?? []).map((item) => (
                  <div
                    key={item.id}
                    className="px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-2 hover:bg-[#faf7f2] transition"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-mono-num px-2 py-0.5 rounded bg-[#f3ede2] text-[#57524a]">
                          T{item.sourceTier} · {item.sourceName}
                        </span>
                        <span className="text-[10px] font-mono-num text-[#15803d] font-semibold">
                          lag {item.ingestLagSec}s
                        </span>
                        {item.matchedCoinIds.map((c) => (
                          <span
                            key={c}
                            className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-[#fef3c7] text-[#b45309]"
                          >
                            {c}
                          </span>
                        ))}
                      </div>
                      <p className="text-xs font-medium text-[#1a1917]">{item.title}</p>
                      {item.dropReason && (
                        <p className="text-[11px] font-mono-num text-[#847d73]">{item.dropReason}</p>
                      )}
                    </div>
                    <span
                      className={`shrink-0 text-[10px] font-mono-num font-bold px-2.5 py-1 rounded-full ${
                        item.filterStatus === "passed"
                          ? "bg-[#dcfce7] text-[#15803d]"
                          : item.filterStatus === "duplicate"
                            ? "bg-[#fef3c7] text-[#b45309]"
                            : "bg-[#f3ede2] text-[#57524a]"
                      }`}
                    >
                      {item.filterStatus.toUpperCase()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ======================== TAB 3: OUTLIERS ======================== */}
        {tab === "outliers" && data && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">Outliers — Early Viral Anomaly Radar</h2>
                <p className="text-xs text-[#57524a]">
                  Flags posts breaking out ≥{data.safetySettings.outlierThresholdMultiple}x above their author&apos;s normal baseline at the exact same age.
                </p>
              </div>
              <span className="text-xs font-mono-num px-3 py-1.5 rounded-lg bg-white border border-[#e5ddd0] text-[#57524a]">
                Threshold: ≥ {data.safetySettings.outlierThresholdMultiple}x baseline
              </span>
            </div>

            <div className="rounded-2xl bg-white border border-[#e5ddd0] overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#faf7f2] border-b border-[#e5ddd0] text-[11px] font-mono-num text-[#847d73]">
                  <tr>
                    <th className="px-4 py-3">ACCOUNT</th>
                    <th className="px-4 py-3">POST &amp; CATEGORY</th>
                    <th className="px-4 py-3">SEEN AT</th>
                    <th className="px-4 py-3">VIEWS</th>
                    <th className="px-4 py-3">BASELINE</th>
                    <th className="px-4 py-3">MULTIPLE</th>
                    <th className="px-4 py-3">24H FORECAST / REAL</th>
                    <th className="px-4 py-3">STATUS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0e9dd]">
                  {data.outliers.map((o) => (
                    <tr key={o.id} className="hover:bg-[#faf7f2]">
                      <td className="px-4 py-3.5 font-mono-num font-semibold">{o.accountHandle}</td>
                      <td className="px-4 py-3.5 max-w-md">
                        <div className="font-medium text-[#1a1917]">{o.snippet}</div>
                        <span className="inline-block mt-1 text-[10px] font-mono-num px-2 py-0.5 rounded bg-[#f3ede2] text-[#57524a]">
                          {o.category}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono-num text-[#57524a]">{o.seenAtAgeMin}m</td>
                      <td className="px-4 py-3.5 font-mono-num font-semibold">
                        {o.viewsAtSeen.toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5 font-mono-num text-[#847d73]">
                        {o.authorBaselineViews.toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5 font-mono-num font-bold text-[#15803d]">
                        {o.multiple.toFixed(2)}x
                      </td>
                      <td className="px-4 py-3.5 font-mono-num text-[#57524a]">
                        {(o.forecast24hViews / 1000).toFixed(0)}k
                        {o.real24hViews
                          ? ` / ${(o.real24hViews / 1000).toFixed(0)}k`
                          : " / tracking"}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`text-[10px] font-mono-num font-bold px-2.5 py-1 rounded-full ${
                            o.status === "confirmed_hit"
                              ? "bg-[#dcfce7] text-[#15803d]"
                              : "bg-[#fef3c7] text-[#b45309]"
                          }`}
                        >
                          {o.status === "confirmed_hit" ? "CONFIRMED HIT" : "WATCHING"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ======================== TAB 4: PERFORMANCE ======================== */}
        {tab === "performance" && data && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div className="p-4 rounded-xl bg-white border border-[#e5ddd0]">
                <div className="text-[11px] font-mono-num text-[#847d73]">PUBLISHED POSTS</div>
                <div className="text-2xl font-mono-num font-bold mt-1">
                  {data.performance.totalPublished}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-white border border-[#e5ddd0]">
                <div className="text-[11px] font-mono-num text-[#847d73]">APPROVED AS WRITTEN</div>
                <div className="text-2xl font-mono-num font-bold text-[#15803d] mt-1">
                  {data.performance.approvedAsWrittenPct}%
                </div>
              </div>
              <div className="p-4 rounded-xl bg-white border border-[#e5ddd0]">
                <div className="text-[11px] font-mono-num text-[#847d73]">EDITED BEFORE POST</div>
                <div className="text-2xl font-mono-num font-bold text-[#b45309] mt-1">
                  {data.performance.approvedAfterEditPct}%
                </div>
              </div>
              <div className="p-4 rounded-xl bg-white border border-[#e5ddd0]">
                <div className="text-[11px] font-mono-num text-[#847d73]">MEDIAN DETECT LAG</div>
                <div className="text-2xl font-mono-num font-bold text-[#15803d] mt-1">
                  {data.performance.medianDetectLagSec}s
                </div>
              </div>
              <div className="p-4 rounded-xl bg-white border border-[#e5ddd0]">
                <div className="text-[11px] font-mono-num text-[#847d73]">MEDIAN PUBLISH CYCLE</div>
                <div className="text-2xl font-mono-num font-bold mt-1">
                  {data.performance.medianPublishCycleMin}m
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {(
                [
                  ["Topics", data.performance.byTopic],
                  ["How the Post Opens", data.performance.byOpener],
                  ["Format (Graphics vs Text)", data.performance.byFormat],
                  ["Sources That Broke It", data.performance.bySource],
                ] as const
              ).map(([title, rows]) => (
                <div key={title} className="p-5 rounded-2xl bg-white border border-[#e5ddd0] space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold">{title}</h3>
                    <span className="text-[11px] font-mono-num text-[#847d73]">
                      1.0x = normal · 2.0x = 2× views
                    </span>
                  </div>
                  <div className="divide-y divide-[#f0e9dd]">
                    {rows.map((r) => (
                      <div key={r.label} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <div className="font-semibold text-[#1a1917]">{r.label}</div>
                          <div className="text-[11px] font-mono-num text-[#847d73]">
                            {r.posts} posts · avg {(r.avgViews / 1000).toFixed(1)}k views
                          </div>
                        </div>
                        <span
                          className={`font-mono-num font-bold px-2.5 py-1 rounded-lg ${
                            r.avgMultiple >= 1.25
                              ? "bg-[#dcfce7] text-[#15803d]"
                              : r.avgMultiple >= 1.0
                                ? "bg-[#f3ede2] text-[#1a1917]"
                                : "bg-[#fee2e2] text-[#dc2626]"
                          }`}
                        >
                          {r.avgMultiple.toFixed(2)}x
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ======================== TAB 5: INTEREST GRAPH ======================== */}
        {tab === "interests" && data && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">Interest Graph — Posting Strength vs. Topical Heat</h2>
                <p className="text-xs text-[#57524a]">
                  X-axis = how well @defaiscope posts perform on a topic (30d). Y-axis = incoming story volume in the last 6h vs normal (&gt;1.5x = Hot).
                </p>
              </div>
              <div className="flex gap-1.5">
                {(["all", "core", "related", "emerging"] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setInterestFilter(f)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer border ${
                      interestFilter === f
                        ? "bg-[#1a1917] text-[#faf7f2] border-[#1a1917]"
                        : "bg-white text-[#57524a] border-[#e5ddd0]"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {/* Interactive SVG Bubble Scatter Plot */}
            <div className="p-5 rounded-2xl bg-white border border-[#e5ddd0]">
              <svg viewBox="0 0 920 360" className="w-full h-auto">
                {/* Grid */}
                <line x1="60" y1="310" x2="880" y2="310" stroke="#e5ddd0" strokeWidth="1.5" />
                <line x1="60" y1="30" x2="60" y2="310" stroke="#e5ddd0" strokeWidth="1.5" />
                {/* Hot threshold line y=1.5x */}
                <line x1="60" y1="190" x2="880" y2="190" stroke="#d97706" strokeDasharray="5 5" strokeWidth="1" />
                <text x="875" y="184" textAnchor="end" fill="#b45309" fontSize="11" fontFamily="monospace">
                  HOT THRESHOLD (1.5x heat)
                </text>
                {/* Axis labels */}
                <text x="470" y="346" textAnchor="middle" fill="#847d73" fontSize="12" fontFamily="monospace">
                  POSTING STRENGTH (0.8x → 1.7x vs Account Normal)
                </text>
                <text x="20" y="170" textAnchor="middle" fill="#847d73" fontSize="12" fontFamily="monospace" transform="rotate(-90 20 170)">
                  TOPICAL HEAT (6h)
                </text>

                {filteredTopics.map((t) => {
                  const cx = Math.min(840, Math.max(95, 60 + ((t.strengthMultiple - 0.8) / 0.9) * 780));
                  const cy = Math.min(285, Math.max(55, 310 - ((t.heatMultiple - 0.8) / 2.2) * 260));
                  const r = Math.min(34, Math.max(14, Math.sqrt(t.storiesThisWeek) * 1.15));
                  const fill =
                    t.part === "core" ? "#1a1917" : t.part === "related" ? "#b45309" : "#15803d";
                  return (
                    <g key={t.id}>
                      <circle
                        cx={cx}
                        cy={cy}
                        r={r}
                        fill={fill}
                        fillOpacity={0.14}
                        stroke={fill}
                        strokeWidth={t.heatMultiple >= 1.5 ? 2 : 1.2}
                        strokeDasharray={t.heatMultiple >= 1.8 ? "4 2" : undefined}
                      />
                      <text
                        x={cx}
                        y={cy + 4}
                        textAnchor="middle"
                        fill="#1a1917"
                        fontSize="11"
                        fontWeight="700"
                      >
                        {t.topic.split(" ")[0]}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Tabular Breakdown */}
            <div className="rounded-2xl bg-white border border-[#e5ddd0] overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#faf7f2] border-b border-[#e5ddd0] text-[11px] font-mono-num text-[#847d73]">
                  <tr>
                    <th className="px-4 py-3">TOPIC</th>
                    <th className="px-4 py-3">PART</th>
                    <th className="px-4 py-3">STRENGTH (POSTS)</th>
                    <th className="px-4 py-3">HEAT (6H)</th>
                    <th className="px-4 py-3">STORIES / WK</th>
                    <th className="px-4 py-3">LINKED TO</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0e9dd]">
                  {filteredTopics.map((t) => (
                    <tr key={t.id} className="hover:bg-[#faf7f2]">
                      <td className="px-4 py-3 font-semibold">{t.topic}</td>
                      <td className="px-4 py-3">
                        <span className="text-[10px] font-mono-num uppercase px-2 py-0.5 rounded bg-[#f3ede2] text-[#57524a]">
                          {t.part}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono-num font-bold text-[#15803d]">
                        {t.strengthMultiple.toFixed(2)}x ({t.postCount})
                      </td>
                      <td className="px-4 py-3 font-mono-num font-semibold text-[#b45309]">
                        {t.heatMultiple.toFixed(2)}x
                      </td>
                      <td className="px-4 py-3 font-mono-num">{t.storiesThisWeek}</td>
                      <td className="px-4 py-3 text-[#57524a]">{t.linkedTo.join(", ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ======================== TAB 6: AUTO-GRAPHICS STUDIO ======================== */}
        {tab === "graphics" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 p-5 rounded-2xl bg-white border border-[#e5ddd0] space-y-4">
              <div>
                <h2 className="text-sm font-bold">Auto-Graphics Studio (Cream Editorial PNGs)</h2>
                <p className="text-xs text-[#57524a] mt-0.5">
                  Instant 1200×675 Satori PNGs fed directly by CoinGecko &amp; DeFiLlama — zero manual math, zero stock-photo errors.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ["ath-tier-list", "Distance from ATH"],
                    ["breaking-headline", "Breaking Headline"],
                    ["sector-movers", "DeFi / AI Movers"],
                    ["tvl-milestone", "Protocol TVL Card"],
                  ] as Array<[GraphicTemplateId, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setStudioTemplate(id)}
                    className={`p-3 rounded-xl text-left text-xs font-semibold border transition cursor-pointer ${
                      studioTemplate === id
                        ? "bg-[#1a1917] border-[#1a1917] text-[#faf7f2]"
                        : "bg-[#faf7f2] border-[#e5ddd0] text-[#57524a]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {studioTemplate === "ath-tier-list" ? (
                <div className="space-y-3">
                  <div>
                    <label className="text-[11px] font-mono-num text-[#847d73]">CARD TITLE</label>
                    <input
                      value={studioTitle}
                      onChange={(e) => setStudioTitle(e.target.value)}
                      className="mt-1 w-full rounded-lg bg-[#faf7f2] border border-[#e5ddd0] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-mono-num text-[#847d73]">SUBTITLE</label>
                    <input
                      value={studioSubtitle}
                      onChange={(e) => setStudioSubtitle(e.target.value)}
                      className="mt-1 w-full rounded-lg bg-[#faf7f2] border border-[#e5ddd0] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-mono-num text-[#847d73]">
                      COINGECKO IDS (COMMA SEPARATED)
                    </label>
                    <input
                      value={studioCoinIds}
                      onChange={(e) => setStudioCoinIds(e.target.value)}
                      className="mt-1 w-full rounded-lg bg-[#faf7f2] border border-[#e5ddd0] px-3 py-2 text-xs font-mono-num"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="text-[11px] font-mono-num text-[#847d73]">OPENER</label>
                    <input
                      value={studioOpener}
                      onChange={(e) => setStudioOpener(e.target.value)}
                      className="mt-1 w-full rounded-lg bg-[#faf7f2] border border-[#e5ddd0] px-3 py-2 text-xs font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-mono-num text-[#847d73]">HEADLINE</label>
                    <textarea
                      rows={3}
                      value={studioHeadline}
                      onChange={(e) => setStudioHeadline(e.target.value)}
                      className="mt-1 w-full rounded-lg bg-[#faf7f2] border border-[#e5ddd0] px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => handleRenderStudio(true)}
                  disabled={busy}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1a1917] hover:bg-[#33302c] text-[#faf7f2] font-bold text-xs transition cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" /> Render with Live CoinGecko
                </button>
                <button
                  onClick={() => handleRenderStudio(false)}
                  disabled={busy}
                  className="px-3.5 py-2.5 rounded-lg bg-[#f3ede2] border border-[#e5ddd0] text-xs font-semibold text-[#1a1917] cursor-pointer"
                >
                  Snapshot
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 p-5 rounded-2xl bg-white border border-[#e5ddd0] flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono-num text-[#847d73]">
                  1200 × 675 PNG PREVIEW {studioRenderMs ? `(${studioRenderMs}ms)` : ""}
                </span>
                {studioPngUrl && (
                  <a
                    href={studioPngUrl}
                    download={`defai-scope-${studioTemplate}.png`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1a1917] text-[#faf7f2] text-xs font-mono-num"
                  >
                    <Download className="w-3.5 h-3.5" /> Export PNG
                  </a>
                )}
              </div>

              {studioPngUrl ? (
                <img
                  src={studioPngUrl}
                  alt="Studio Preview"
                  className="w-full rounded-xl border border-[#e5ddd0]"
                />
              ) : (
                <div className="aspect-video rounded-xl bg-[#faf7f2] border border-dashed border-[#c8bcae] flex flex-col items-center justify-center gap-2 text-xs text-[#847d73]">
                  <ImageIcon className="w-8 h-8 text-[#847d73]" />
                  <span>Click &ldquo;Render with Live CoinGecko&rdquo; to generate a crisp Cream PNG</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ======================== TAB 7: SOURCES (150-250+ READY) ======================== */}
        {tab === "sources" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 rounded-2xl bg-white border border-[#e5ddd0] overflow-hidden flex flex-col">
              <div className="px-5 py-3.5 border-b border-[#e5ddd0] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold">
                    Sources ({data?.stats.activeSources ?? 0} active / {data?.stats.totalSources ?? 0} total — built for 250+)
                  </span>
                  <span className="text-[11px] font-mono-num text-[#847d73]">
                    Concurrency pool: 20 parallel feeds
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <div className="relative flex-1 min-w-[180px]">
                    <Search className="w-3.5 h-3.5 text-[#847d73] absolute left-3 top-2.5" />
                    <input
                      value={sourceQuery}
                      onChange={(e) => setSourceQuery(e.target.value)}
                      placeholder="Filter 250+ sources by name, handle, URL..."
                      className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#faf7f2] border border-[#e5ddd0] text-xs"
                    />
                  </div>
                  <select
                    value={sourceTypeFilter}
                    onChange={(e) => setSourceTypeFilter(e.target.value as "all" | SourceType)}
                    className="rounded-lg bg-[#faf7f2] border border-[#e5ddd0] px-2.5 py-2 text-xs"
                  >
                    <option value="all">All Types</option>
                    <option value="x_account">X Accounts</option>
                    <option value="rss">RSS Feeds</option>
                    <option value="exchange_api">Exchange APIs</option>
                    <option value="official">Official / Gov</option>
                  </select>
                </div>
              </div>
              <div className="divide-y divide-[#f0e9dd] max-h-[540px] overflow-y-auto">
                {filteredSources.map((src) => (
                  <div key={src.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold">{src.name}</span>
                        <span className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-[#f3ede2] text-[#57524a]">
                          {src.type}
                        </span>
                        <span className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-[#fef3c7] text-[#b45309]">
                          Tier {src.tier}
                        </span>
                      </div>
                      <p className="text-[11px] font-mono-num text-[#847d73] truncate max-w-md mt-0.5">
                        {src.urlOrHandle}
                      </p>
                    </div>
                    <button
                      onClick={() => handleToggleSource(src.id)}
                      className={`px-3 py-1 rounded-full text-[11px] font-mono-num font-bold cursor-pointer transition ${
                        src.enabled
                          ? "bg-[#dcfce7] text-[#15803d]"
                          : "bg-[#f3ede2] text-[#847d73]"
                      }`}
                    >
                      {src.enabled ? "ON" : "OFF"}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-5">
              {/* Bulk Importer for Boss's 150-250+ Source List */}
              <form
                onSubmit={handleBulkImport}
                className="p-5 rounded-2xl bg-white border border-[#e5ddd0] space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold flex items-center gap-1.5">
                    <Upload className="w-4 h-4 text-[#b45309]" /> Bulk Import (150–250+ Sources)
                  </h3>
                  <select
                    value={bulkTier}
                    onChange={(e) => setBulkTier(Number(e.target.value) as SourceTier)}
                    className="rounded-lg bg-[#faf7f2] border border-[#e5ddd0] px-2 py-1 text-[11px]"
                  >
                    <option value={1}>Default Tier 1</option>
                    <option value={2}>Default Tier 2</option>
                    <option value={3}>Default Tier 3</option>
                  </select>
                </div>
                <p className="text-[11px] text-[#57524a]">
                  Paste one per line: <code className="font-mono-num">@handle</code>,{" "}
                  <code className="font-mono-num">https://x.com/handle</code>, RSS URL, or CSV{" "}
                  <code className="font-mono-num">Name, URL, Tier</code>. Auto-detects type &amp; skips duplicates.
                </p>
                <textarea
                  rows={6}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={"@VitalikButerin\n@WuBlockchain\nhttps://www.theblock.co/rss.xml\nBybit News, https://announcements.bybit.com/rss, 1"}
                  className="w-full rounded-lg bg-[#faf7f2] border border-[#e5ddd0] p-3 text-xs font-mono-num"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 rounded-lg bg-[#1a1917] hover:bg-[#33302c] text-[#faf7f2] font-bold text-xs cursor-pointer"
                >
                  Import Source List
                </button>
              </form>

              {/* Single Source Add */}
              <form
                onSubmit={handleAddSource}
                className="p-5 rounded-2xl bg-white border border-[#e5ddd0] space-y-3"
              >
                <h3 className="text-xs font-bold flex items-center gap-1.5">
                  <Plus className="w-4 h-4" /> Add Single Source
                </h3>
                <input
                  value={newSourceName}
                  onChange={(e) => setNewSourceName(e.target.value)}
                  placeholder="Source name"
                  className="w-full rounded-lg bg-[#faf7f2] border border-[#e5ddd0] px-3 py-2 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newSourceType}
                    onChange={(e) => setNewSourceType(e.target.value as SourceType)}
                    className="rounded-lg bg-[#faf7f2] border border-[#e5ddd0] px-2.5 py-2 text-xs"
                  >
                    <option value="rss">RSS Feed</option>
                    <option value="x_account">X Account</option>
                    <option value="exchange_api">Exchange API</option>
                    <option value="official">Official / Gov</option>
                  </select>
                  <select
                    value={newSourceTier}
                    onChange={(e) => setNewSourceTier(Number(e.target.value) as SourceTier)}
                    className="rounded-lg bg-[#faf7f2] border border-[#e5ddd0] px-2.5 py-2 text-xs"
                  >
                    <option value={1}>Tier 1 (Trusted)</option>
                    <option value={2}>Tier 2 (Standard)</option>
                    <option value={3}>Tier 3 (Confirm)</option>
                  </select>
                </div>
                <input
                  value={newSourceUrl}
                  onChange={(e) => setNewSourceUrl(e.target.value)}
                  placeholder="RSS URL or X handle"
                  className="w-full rounded-lg bg-[#faf7f2] border border-[#e5ddd0] px-3 py-2 text-xs font-mono-num"
                />
                <button
                  type="submit"
                  className="w-full py-2 rounded-lg bg-[#f3ede2] hover:bg-[#e5ddd0] text-[#1a1917] font-bold text-xs cursor-pointer"
                >
                  Add Source
                </button>
              </form>

              <div className="p-4 rounded-2xl bg-white border border-[#e5ddd0] space-y-2">
                <h3 className="text-xs font-bold flex items-center gap-1.5">
                  <Cpu className="w-4 h-4 text-[#57524a]" /> Deterministic Pre-Filter ({DEFAI_KEYWORDS.length} keywords)
                </h3>
                <div className="flex flex-wrap gap-1">
                  {DEFAI_KEYWORDS.slice(0, 24).map((kw) => (
                    <span
                      key={kw}
                      className="text-[10px] font-mono-num px-2 py-0.5 rounded bg-[#faf7f2] border border-[#e5ddd0] text-[#57524a]"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ======================== TAB 8: SETTINGS & SAFETY ======================== */}
        {tab === "settings" && data && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 p-5 rounded-2xl bg-white border border-[#e5ddd0] space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-[#b45309]" /> Account Safety &amp; Kill Switch
                  </h2>
                  <p className="text-xs text-[#57524a] mt-0.5">
                    Single-account Lean mode (@defaiscope). Official X API v2 publishing only.
                  </p>
                </div>
                <button
                  onClick={() =>
                    handleUpdateSafety({
                      livePostingEnabled: !data.safetySettings.livePostingEnabled,
                    })
                  }
                  className={`px-3.5 py-2 rounded-lg font-mono-num text-xs font-bold cursor-pointer transition ${
                    data.safetySettings.livePostingEnabled
                      ? "bg-[#15803d] text-white"
                      : "bg-[#fee2e2] text-[#dc2626]"
                  }`}
                >
                  {data.safetySettings.livePostingEnabled ? "LIVE POSTING: ON" : "KILL SWITCH: DRY-RUN"}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-[#faf7f2] border border-[#e5ddd0]">
                  <div className="text-[10px] font-mono-num text-[#847d73]">DAILY POST CAP</div>
                  <div className="text-lg font-mono-num font-bold mt-1">
                    {data.safetySettings.postsToday} / {data.safetySettings.dailyPostCap}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#faf7f2] border border-[#e5ddd0]">
                  <div className="text-[10px] font-mono-num text-[#847d73]">JITTER RANGE</div>
                  <div className="text-lg font-mono-num font-bold mt-1">
                    {data.safetySettings.jitterMinSec}s – {data.safetySettings.jitterMaxSec}s
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#faf7f2] border border-[#e5ddd0]">
                  <div className="text-[10px] font-mono-num text-[#847d73]">SAME-STORY COOLDOWN</div>
                  <div className="text-lg font-mono-num font-bold mt-1">
                    {data.safetySettings.sameStoryCooldownMin} min
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#faf7f2] border border-[#e5ddd0]">
                  <div className="text-[10px] font-mono-num text-[#847d73]">OUTLIER TRIGGER</div>
                  <div className="text-lg font-mono-num font-bold text-[#15803d] mt-1">
                    ≥ {data.safetySettings.outlierThresholdMultiple}x baseline
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 p-5 rounded-2xl bg-white border border-[#e5ddd0] space-y-4">
              <div>
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#15803d]" /> Closed-Loop Style Memory ({data.stats.activeStyleRules} active)
                </h2>
                <p className="text-xs text-[#57524a] mt-0.5">
                  Injected automatically into every drafting prompt. Updated whenever editors promote feedback.
                </p>
              </div>

              <div className="space-y-2 max-h-72 overflow-y-auto">
                {data.styleRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="p-3 rounded-xl bg-[#faf7f2] border border-[#e5ddd0] flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-[#f3ede2] text-[#b45309] font-semibold">
                          {rule.ruleType}
                        </span>
                        <span className="text-[10px] font-mono-num text-[#847d73]">
                          {rule.sourceFeedbackCount}× reinforced
                        </span>
                      </div>
                      <p
                        className={`text-xs ${
                          rule.active ? "text-[#1a1917]" : "text-[#847d73] line-through"
                        }`}
                      >
                        {rule.instruction}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => handleToggleRule(rule.id)}
                        className="text-[10px] font-mono-num px-2 py-1 rounded bg-white border border-[#e5ddd0] text-[#57524a] cursor-pointer"
                      >
                        {rule.active ? "ON" : "OFF"}
                      </button>
                      <button
                        onClick={() => handleDeleteRule(rule.id)}
                        className="p-1 rounded text-[#dc2626]/70 hover:text-[#dc2626] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddRule} className="flex gap-2">
                <select
                  value={newRuleType}
                  onChange={(e) => setNewRuleType(e.target.value as StyleRuleType)}
                  className="rounded-lg bg-[#faf7f2] border border-[#e5ddd0] px-2.5 py-2 text-xs"
                >
                  <option value="opener">Opener</option>
                  <option value="tone">Tone</option>
                  <option value="formatting">Formatting</option>
                  <option value="banned_phrase">Banned</option>
                  <option value="graphic_layout">Graphic</option>
                </select>
                <input
                  value={newRuleInstruction}
                  onChange={(e) => setNewRuleInstruction(e.target.value)}
                  placeholder="Add a permanent editorial style rule..."
                  className="flex-1 rounded-lg bg-[#faf7f2] border border-[#e5ddd0] px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-lg bg-[#1a1917] text-[#faf7f2] font-bold text-xs cursor-pointer"
                >
                  Add
                </button>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
