"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  Flame,
  Image as ImageIcon,
  Layers,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Shield,
  ShieldAlert,
  Sparkles,
  Trash2,
  XCircle,
  Zap,
} from "lucide-react";
import {
  DEFAI_KEYWORDS,
  type Draft,
  type GraphicTemplateId,
  type RawItem,
  type SafetySettings,
  type Source,
  type SourceTier,
  type SourceType,
  type StyleRule,
  type StyleRuleType,
} from "@defai/shared";

type TabId = "queue" | "stream" | "graphics" | "sources" | "settings";

interface TerminalState {
  sources: Source[];
  rawItems: RawItem[];
  drafts: Draft[];
  styleRules: StyleRule[];
  safetySettings: SafetySettings;
  stats: {
    waitingDrafts: number;
    urgentDrafts: number;
    publishedDrafts: number;
    droppedNoiseCount: number;
    dedupedCount: number;
    activeSources: number;
    cachedCoins: number;
    activeStyleRules: number;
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

  // Queue draft graphic preview cache
  const [draftPreviewUrl, setDraftPreviewUrl] = useState<string | null>(null);

  // Auto-Graphics Studio state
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

  // Add Source state
  const [newSourceName, setNewSourceName] = useState("");
  const [newSourceType, setNewSourceType] = useState<SourceType>("rss");
  const [newSourceUrl, setNewSourceUrl] = useState("");
  const [newSourceTier, setNewSourceTier] = useState<SourceTier>(2);

  // Add Style Rule state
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
      if (action === "reject") {
        notify(`Draft rejected & logged${ruleMsg}`);
      } else {
        notify(
          `${json.dryRun ? "[DRY-RUN] " : ""}Dispatched (${action === "approve_immediate" ? "0s immediate" : `${json.jitterDelaySec}s jitter`})${ruleMsg}`
        );
      }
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
          timestampLabel: `${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC · DEFAI SCOPE`,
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
        notify(`Rendered 1200x675 PNG in ${json.renderMs}ms`);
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
    { id: "graphics", label: "Auto-Graphics Studio", icon: <ImageIcon className="w-4 h-4" /> },
    { id: "sources", label: "Sources & Filters", icon: <Activity className="w-4 h-4" />, badge: data?.stats.activeSources },
    { id: "settings", label: "Settings & Safety", icon: <Shield className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Institutional Header Bar */}
      <header className="sticky top-0 z-30 border-b border-[rgba(167,139,250,0.22)] bg-[#130b29]/90 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#f4ca64] text-[#130b29] font-mono-num font-bold text-base flex items-center justify-center shadow-lg shadow-[#f4ca64]/20">
              DS
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold tracking-wide text-sm text-[#f8f7fc]">
                  DEFAI SCOPE
                </span>
                <span className="text-[11px] font-mono-num px-2 py-0.5 rounded-full bg-[#251647] border border-[rgba(167,139,250,0.25)] text-[#d4c4fb]">
                  @defaiscope
                </span>
              </div>
              <p className="text-[11px] font-mono-num text-[#9b87cc]">
                {data
                  ? `${data.stats.waitingDrafts} waiting · ${data.stats.urgentDrafts} urgent · ${data.stats.activeSources} sources · ${data.stats.cachedCoins} CoinGecko assets`
                  : "Loading engine telemetry..."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-2 text-xs font-mono-num px-3 py-1.5 rounded-lg bg-[#1b1035] border border-[rgba(167,139,250,0.22)]">
              <span
                className={`w-2 h-2 rounded-full ${
                  data?.safetySettings.livePostingEnabled
                    ? "bg-[#34d399] animate-pulse"
                    : "bg-[#f4ca64]"
                }`}
              />
              <span className="text-[#c4b5e8]">
                {data?.safetySettings.livePostingEnabled ? "LIVE X POSTING" : "SAFE DRY-RUN"}
              </span>
              <span className="text-[#9b87cc]">|</span>
              <span className="text-[#f4ca64]">
                LLM ${(data?.safetySettings.llmSpendTodayUsd ?? 0).toFixed(3)} / $
                {(data?.safetySettings.dailyLlmBudgetUsd ?? 2).toFixed(2)}
              </span>
            </div>

            <button
              onClick={handleRunCycle}
              disabled={busy}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#f4ca64] hover:bg-[#f7d57f] text-[#130b29] font-semibold text-xs transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`} />
              Run Ingest Cycle
            </button>
          </div>
        </div>

        {/* 5-Tab Navigation Bar */}
        <div className="max-w-[1440px] mx-auto px-5 flex items-center gap-1 overflow-x-auto">
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition whitespace-nowrap cursor-pointer ${
                  active
                    ? "border-[#f4ca64] text-[#f4ca64]"
                    : "border-transparent text-[#c4b5e8] hover:text-white"
                }`}
              >
                {t.icon}
                {t.label}
                {t.badge !== undefined && (
                  <span
                    className={`font-mono-num text-[10px] px-1.5 py-0.5 rounded-full ${
                      active
                        ? "bg-[#f4ca64]/20 text-[#f4ca64]"
                        : "bg-[#251647] text-[#d4c4fb]"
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

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md px-4 py-3 rounded-xl bg-[#251647] border border-[#f4ca64]/60 text-xs font-mono-num text-[#f8f7fc] shadow-2xl">
          {toast}
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-5 py-6">
        {/* ======================== TAB 1: QUEUE ======================== */}
        {tab === "queue" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left Draft List */}
            <div className="lg:col-span-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#f8f7fc]">
                  Editorial Queue ({queuedDrafts.length})
                </h2>
                <span className="text-[11px] font-mono-num text-[#9b87cc]">
                  Target: &lt;60s approval
                </span>
              </div>

              {queuedDrafts.length === 0 ? (
                <div className="p-6 rounded-xl bg-[#1b1035] border border-[rgba(167,139,250,0.22)] text-center text-xs text-[#9b87cc]">
                  Queue is clear! Click <strong className="text-[#f4ca64]">Run Ingest Cycle</strong> to pull fresh breaking stories.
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
                          ? "bg-[#251647] border-[#f4ca64]/60 shadow-lg shadow-[#f4ca64]/5"
                          : "bg-[#1b1035] border-[rgba(167,139,250,0.22)] hover:bg-[#251647]/70"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-1.5">
                          {d.urgent && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-mono-num font-bold px-2 py-0.5 rounded bg-[#fb7185]/20 text-[#fb7185]">
                              <Flame className="w-3 h-3" /> URGENT
                            </span>
                          )}
                          <span className="text-[10px] font-mono-num px-2 py-0.5 rounded bg-[#130b29] text-[#f4ca64]">
                            SCORE {d.score.toFixed(1)}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono-num text-[#9b87cc]">
                          ${d.llmCostUsd.toFixed(4)}
                        </span>
                      </div>
                      <p className="text-xs text-[#f8f7fc] line-clamp-3 leading-relaxed">
                        {d.editedCopy ?? d.originalCopy}
                      </p>
                      {d.marketSnapshots.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2.5">
                          {d.marketSnapshots.map((m) => (
                            <span
                              key={m.id}
                              className="text-[10px] font-mono-num px-2 py-0.5 rounded bg-[#130b29] border border-[rgba(167,139,250,0.2)] text-[#d4c4fb]"
                            >
                              ${m.symbol} ${m.currentPrice.toLocaleString()}{" "}
                              <span
                                className={
                                  m.change24h >= 0 ? "text-[#34d399]" : "text-[#fb7185]"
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

            {/* Right Active Draft Editor & Preview */}
            <div className="lg:col-span-8">
              {activeDraft ? (
                <div className="p-5 rounded-2xl bg-[#1b1035] border border-[rgba(167,139,250,0.22)] space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[#f8f7fc]">
                          DEFAI Scope
                        </span>
                        <span className="text-xs font-mono-num text-[#9b87cc]">
                          @defaiscope
                        </span>
                        <span className="text-[10px] font-mono-num px-2 py-0.5 rounded bg-[#251647] text-[#d4c4fb]">
                          {activeDraft.llmModel}
                        </span>
                      </div>
                      <p className="text-xs text-[#c4b5e8] mt-1">
                        {activeDraft.reasoning}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleDraftAction("approve_immediate")}
                        disabled={busy}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#f4ca64] hover:bg-[#f7d57f] text-[#130b29] font-bold text-xs transition cursor-pointer"
                      >
                        <Zap className="w-3.5 h-3.5" /> Publish Now
                      </button>
                      <button
                        onClick={() => handleDraftAction("approve_jitter")}
                        disabled={busy}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#251647] hover:bg-[#2e1c57] border border-[rgba(167,139,250,0.3)] text-[#f8f7fc] font-semibold text-xs transition cursor-pointer"
                      >
                        <Clock className="w-3.5 h-3.5 text-[#d4c4fb]" /> Publish + Jitter
                      </button>
                      <button
                        onClick={() => handleDraftAction("reject")}
                        disabled={busy}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#fb7185]/15 hover:bg-[#fb7185]/25 border border-[#fb7185]/40 text-[#fb7185] font-semibold text-xs transition cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>

                  {/* Inline Copy Editor */}
                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <label className="text-[11px] font-mono-num uppercase tracking-wider text-[#9b87cc]">
                        X Post Copy (Live Editable)
                      </label>
                      <span
                        className={`text-[11px] font-mono-num ${
                          editorText.length > 280 ? "text-[#fb7185]" : "text-[#9b87cc]"
                        }`}
                      >
                        {editorText.length} / 280 chars
                      </span>
                    </div>
                    <textarea
                      value={editorText}
                      onChange={(e) => setEditorText(e.target.value)}
                      rows={4}
                      className="w-full rounded-xl bg-[#130b29] border border-[rgba(167,139,250,0.25)] focus:border-[#f4ca64] focus:outline-none p-3.5 text-sm text-[#f8f7fc] leading-relaxed"
                    />
                  </div>

                  {/* Auto-Rendered Satori Branded Graphic Preview */}
                  {draftPreviewUrl && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-mono-num uppercase tracking-wider text-[#9b87cc]">
                          Auto-Rendered DEFAI Scope Graphic ({activeDraft.graphicTemplate})
                        </span>
                        <a
                          href={draftPreviewUrl}
                          download={`defai-scope-${activeDraft.id}.png`}
                          className="inline-flex items-center gap-1 text-[11px] font-mono-num text-[#f4ca64] hover:underline"
                        >
                          <Download className="w-3 h-3" /> Download PNG
                        </a>
                      </div>
                      <img
                        src={draftPreviewUrl}
                        alt="DEFAI Scope Branded Graphic"
                        className="w-full rounded-xl border border-[rgba(167,139,250,0.25)] shadow-xl"
                      />
                    </div>
                  )}

                  {/* Closed-Loop Editorial Feedback Box */}
                  <div className="p-4 rounded-xl bg-[#130b29] border border-[rgba(167,139,250,0.22)] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#d4c4fb] flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#f4ca64]" />
                        Closed-Loop Style Memory Note
                      </span>
                      <label className="flex items-center gap-2 text-xs text-[#c4b5e8] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={promoteToRule}
                          onChange={(e) => setPromoteToRule(e.target.checked)}
                          className="accent-[#f4ca64]"
                        />
                        Auto-promote to active Style Rule
                      </label>
                    </div>
                    <input
                      type="text"
                      value={feedbackNote}
                      onChange={(e) => setFeedbackNote(e.target.value)}
                      placeholder="e.g. Always keep TVL headlines under 180 chars and lead with exact $ figure..."
                      className="w-full rounded-lg bg-[#1b1035] border border-[rgba(167,139,250,0.2)] px-3 py-2 text-xs text-[#f8f7fc] focus:border-[#f4ca64] focus:outline-none"
                    />
                  </div>
                </div>
              ) : (
                <div className="p-10 rounded-2xl bg-[#1b1035] border border-[rgba(167,139,250,0.22)] text-center text-sm text-[#9b87cc]">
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
              <div className="p-4 rounded-xl bg-[#1b1035] border border-[rgba(167,139,250,0.22)]">
                <div className="text-[11px] font-mono-num text-[#9b87cc]">RAW ITEMS</div>
                <div className="text-2xl font-mono-num font-bold text-[#f8f7fc] mt-1">
                  {data?.rawItems.length ?? 0}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#1b1035] border border-[rgba(167,139,250,0.22)]">
                <div className="text-[11px] font-mono-num text-[#9b87cc]">DROPPED AT $0 LLM</div>
                <div className="text-2xl font-mono-num font-bold text-[#34d399] mt-1">
                  {data?.stats.droppedNoiseCount ?? 0}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#1b1035] border border-[rgba(167,139,250,0.22)]">
                <div className="text-[11px] font-mono-num text-[#9b87cc]">MINILM DEDUPED</div>
                <div className="text-2xl font-mono-num font-bold text-[#f4ca64] mt-1">
                  {data?.stats.dedupedCount ?? 0}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#1b1035] border border-[rgba(167,139,250,0.22)]">
                <div className="text-[11px] font-mono-num text-[#9b87cc]">TARGET DETECTION SLA</div>
                <div className="text-2xl font-mono-num font-bold text-[#d4c4fb] mt-1">
                  &lt; 30s
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-[#1b1035] border border-[rgba(167,139,250,0.22)] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[rgba(167,139,250,0.2)] flex items-center justify-between">
                <span className="text-xs font-bold text-[#f8f7fc]">
                  Real-Time Firehose (Unclustered Ingestion Log)
                </span>
                <span className="text-[11px] font-mono-num text-[#9b87cc]">
                  Stage 1 → Stage 2 Deterministic Filter
                </span>
              </div>
              <div className="divide-y divide-[rgba(167,139,250,0.14)]">
                {(data?.rawItems ?? []).map((item) => (
                  <div
                    key={item.id}
                    className="px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-2 hover:bg-[#251647]/40 transition"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-mono-num px-2 py-0.5 rounded bg-[#130b29] text-[#d4c4fb]">
                          T{item.sourceTier} · {item.sourceName}
                        </span>
                        <span className="text-[10px] font-mono-num text-[#34d399]">
                          lag {item.ingestLagSec}s
                        </span>
                        {item.matchedCoinIds.map((c) => (
                          <span
                            key={c}
                            className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-[#f4ca64]/15 text-[#f4ca64]"
                          >
                            {c}
                          </span>
                        ))}
                      </div>
                      <p className="text-xs font-medium text-[#f8f7fc]">{item.title}</p>
                      {item.dropReason && (
                        <p className="text-[11px] font-mono-num text-[#9b87cc]">
                          {item.dropReason}
                        </p>
                      )}
                    </div>
                    <span
                      className={`shrink-0 text-[10px] font-mono-num font-bold px-2.5 py-1 rounded-full ${
                        item.filterStatus === "passed"
                          ? "bg-[#34d399]/15 text-[#34d399]"
                          : item.filterStatus === "duplicate"
                            ? "bg-[#f4ca64]/15 text-[#f4ca64]"
                            : "bg-[#9b87cc]/15 text-[#9b87cc]"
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

        {/* ======================== TAB 3: AUTO-GRAPHICS STUDIO ======================== */}
        {tab === "graphics" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 p-5 rounded-2xl bg-[#1b1035] border border-[rgba(167,139,250,0.22)] space-y-4">
              <div>
                <h2 className="text-sm font-bold text-[#f8f7fc]">
                  Auto-Graphics Studio (Satori → PNG)
                </h2>
                <p className="text-xs text-[#9b87cc] mt-0.5">
                  Replace Coinvo&apos;s mismatched stock photos &amp; stale third-party screenshots with instant branded DEFAI Scope data cards.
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
                        ? "bg-[#251647] border-[#f4ca64] text-[#f4ca64]"
                        : "bg-[#130b29] border-[rgba(167,139,250,0.2)] text-[#c4b5e8]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {studioTemplate === "ath-tier-list" ? (
                <div className="space-y-3">
                  <div>
                    <label className="text-[11px] font-mono-num text-[#9b87cc]">CARD TITLE</label>
                    <input
                      value={studioTitle}
                      onChange={(e) => setStudioTitle(e.target.value)}
                      className="mt-1 w-full rounded-lg bg-[#130b29] border border-[rgba(167,139,250,0.25)] px-3 py-2 text-xs text-[#f8f7fc]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-mono-num text-[#9b87cc]">SUBTITLE</label>
                    <input
                      value={studioSubtitle}
                      onChange={(e) => setStudioSubtitle(e.target.value)}
                      className="mt-1 w-full rounded-lg bg-[#130b29] border border-[rgba(167,139,250,0.25)] px-3 py-2 text-xs text-[#f8f7fc]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-mono-num text-[#9b87cc]">
                      COINGECKO IDS (COMMA SEPARATED)
                    </label>
                    <input
                      value={studioCoinIds}
                      onChange={(e) => setStudioCoinIds(e.target.value)}
                      className="mt-1 w-full rounded-lg bg-[#130b29] border border-[rgba(167,139,250,0.25)] px-3 py-2 text-xs font-mono-num text-[#f8f7fc]"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="text-[11px] font-mono-num text-[#9b87cc]">OPENER</label>
                    <input
                      value={studioOpener}
                      onChange={(e) => setStudioOpener(e.target.value)}
                      className="mt-1 w-full rounded-lg bg-[#130b29] border border-[rgba(167,139,250,0.25)] px-3 py-2 text-xs font-mono-num text-[#f8f7fc]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-mono-num text-[#9b87cc]">HEADLINE</label>
                    <textarea
                      rows={3}
                      value={studioHeadline}
                      onChange={(e) => setStudioHeadline(e.target.value)}
                      className="mt-1 w-full rounded-lg bg-[#130b29] border border-[rgba(167,139,250,0.25)] px-3 py-2 text-xs text-[#f8f7fc]"
                    />
                  </div>
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => handleRenderStudio(true)}
                  disabled={busy}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#f4ca64] hover:bg-[#f7d57f] text-[#130b29] font-bold text-xs transition cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" /> Render with Live CoinGecko
                </button>
                <button
                  onClick={() => handleRenderStudio(false)}
                  disabled={busy}
                  className="px-3.5 py-2.5 rounded-lg bg-[#251647] border border-[rgba(167,139,250,0.3)] text-xs font-semibold text-[#d4c4fb] cursor-pointer"
                >
                  Snapshot
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 p-5 rounded-2xl bg-[#1b1035] border border-[rgba(167,139,250,0.22)] flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono-num text-[#9b87cc]">
                  1200 × 675 PNG PREVIEW {studioRenderMs ? `(${studioRenderMs}ms)` : ""}
                </span>
                {studioPngUrl && (
                  <a
                    href={studioPngUrl}
                    download={`defai-scope-${studioTemplate}.png`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#251647] border border-[#f4ca64]/50 text-xs font-mono-num text-[#f4ca64]"
                  >
                    <Download className="w-3.5 h-3.5" /> Export PNG
                  </a>
                )}
              </div>

              {studioPngUrl ? (
                <img
                  src={studioPngUrl}
                  alt="Studio Preview"
                  className="w-full rounded-xl border border-[rgba(167,139,250,0.25)] shadow-2xl"
                />
              ) : (
                <div className="aspect-video rounded-xl bg-[#130b29] border border-dashed border-[rgba(167,139,250,0.3)] flex flex-col items-center justify-center gap-2 text-xs text-[#9b87cc]">
                  <ImageIcon className="w-8 h-8 text-[#f4ca64]/60" />
                  <span>Click &ldquo;Render with Live CoinGecko&rdquo; to generate a crisp PNG</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ======================== TAB 4: SOURCES & FILTERS ======================== */}
        {tab === "sources" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 rounded-2xl bg-[#1b1035] border border-[rgba(167,139,250,0.22)] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[rgba(167,139,250,0.2)] flex items-center justify-between">
                <span className="text-xs font-bold text-[#f8f7fc]">
                  Active Ingestion Sources ({data?.stats.activeSources ?? 0} / {data?.sources.length ?? 0})
                </span>
                <span className="text-[11px] font-mono-num text-[#9b87cc]">
                  Tier 1 = Auto-Trusted · Tier 2 = Corroborated · Tier 3 = Confirm Only
                </span>
              </div>
              <div className="divide-y divide-[rgba(167,139,250,0.14)]">
                {(data?.sources ?? []).map((src) => (
                  <div
                    key={src.id}
                    className="px-5 py-3 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#f8f7fc]">
                          {src.name}
                        </span>
                        <span className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-[#130b29] text-[#d4c4fb]">
                          {src.type}
                        </span>
                        <span className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-[#f4ca64]/15 text-[#f4ca64]">
                          Tier {src.tier}
                        </span>
                      </div>
                      <p className="text-[11px] font-mono-num text-[#9b87cc] truncate max-w-md mt-0.5">
                        {src.urlOrHandle}
                      </p>
                    </div>
                    <button
                      onClick={() => handleToggleSource(src.id)}
                      className={`px-3 py-1 rounded-full text-[11px] font-mono-num font-bold cursor-pointer transition ${
                        src.enabled
                          ? "bg-[#34d399]/20 text-[#34d399] border border-[#34d399]/40"
                          : "bg-[#130b29] text-[#9b87cc] border border-[rgba(167,139,250,0.2)]"
                      }`}
                    >
                      {src.enabled ? "ON" : "OFF"}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-4 space-y-5">
              <form
                onSubmit={handleAddSource}
                className="p-5 rounded-2xl bg-[#1b1035] border border-[rgba(167,139,250,0.22)] space-y-3"
              >
                <h3 className="text-xs font-bold text-[#f8f7fc] flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-[#f4ca64]" /> Add Ingestion Source
                </h3>
                <input
                  value={newSourceName}
                  onChange={(e) => setNewSourceName(e.target.value)}
                  placeholder="Source name (e.g. Vitalik Blog RSS)"
                  className="w-full rounded-lg bg-[#130b29] border border-[rgba(167,139,250,0.25)] px-3 py-2 text-xs text-[#f8f7fc]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newSourceType}
                    onChange={(e) => setNewSourceType(e.target.value as SourceType)}
                    className="rounded-lg bg-[#130b29] border border-[rgba(167,139,250,0.25)] px-2.5 py-2 text-xs text-[#f8f7fc]"
                  >
                    <option value="rss">RSS Feed</option>
                    <option value="x_account">X Account</option>
                    <option value="exchange_api">Exchange API</option>
                    <option value="official">Official / Gov</option>
                  </select>
                  <select
                    value={newSourceTier}
                    onChange={(e) => setNewSourceTier(Number(e.target.value) as SourceTier)}
                    className="rounded-lg bg-[#130b29] border border-[rgba(167,139,250,0.25)] px-2.5 py-2 text-xs text-[#f8f7fc]"
                  >
                    <option value={1}>Tier 1 (Trusted)</option>
                    <option value={2}>Tier 2 (Standard)</option>
                    <option value={3}>Tier 3 (Confirm)</option>
                  </select>
                </div>
                <input
                  value={newSourceUrl}
                  onChange={(e) => setNewSourceUrl(e.target.value)}
                  placeholder="RSS URL or X handle (without @)"
                  className="w-full rounded-lg bg-[#130b29] border border-[rgba(167,139,250,0.25)] px-3 py-2 text-xs font-mono-num text-[#f8f7fc]"
                />
                <button
                  type="submit"
                  className="w-full py-2 rounded-lg bg-[#f4ca64] text-[#130b29] font-bold text-xs cursor-pointer"
                >
                  Add Source
                </button>
              </form>

              <div className="p-5 rounded-2xl bg-[#1b1035] border border-[rgba(167,139,250,0.22)] space-y-2.5">
                <h3 className="text-xs font-bold text-[#f8f7fc] flex items-center gap-1.5">
                  <Cpu className="w-4 h-4 text-[#d4c4fb]" /> Zero-Cost Deterministic Taxonomy
                </h3>
                <p className="text-[11px] text-[#9b87cc]">
                  Items matching any of these {DEFAI_KEYWORDS.length} DEFAI Scope keywords or {data?.stats.cachedCoins ?? 0} cached CoinGecko assets pass to dedupe; everything else drops at $0 LLM cost.
                </p>
                <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto pt-1">
                  {DEFAI_KEYWORDS.slice(0, 32).map((kw) => (
                    <span
                      key={kw}
                      className="text-[10px] font-mono-num px-2 py-0.5 rounded bg-[#130b29] text-[#d4c4fb] border border-[rgba(167,139,250,0.18)]"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ======================== TAB 5: SETTINGS & SAFETY ======================== */}
        {tab === "settings" && data && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Account Safety Controls */}
            <div className="lg:col-span-6 p-5 rounded-2xl bg-[#1b1035] border border-[rgba(167,139,250,0.22)] space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-[#f8f7fc] flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-[#f4ca64]" /> Account Safety &amp; Kill Switch
                  </h2>
                  <p className="text-xs text-[#9b87cc] mt-0.5">
                    Posts go out strictly through the Official X API v2 ($0.015/post).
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
                      ? "bg-[#34d399] text-[#130b29]"
                      : "bg-[#fb7185]/20 text-[#fb7185] border border-[#fb7185]/40"
                  }`}
                >
                  {data.safetySettings.livePostingEnabled ? "LIVE POSTING: ON" : "KILL SWITCH: DRY-RUN"}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-[#130b29] border border-[rgba(167,139,250,0.2)]">
                  <div className="text-[10px] font-mono-num text-[#9b87cc]">DAILY POST CAP</div>
                  <div className="text-lg font-mono-num font-bold text-[#f8f7fc] mt-1">
                    {data.safetySettings.postsToday} / {data.safetySettings.dailyPostCap}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#130b29] border border-[rgba(167,139,250,0.2)]">
                  <div className="text-[10px] font-mono-num text-[#9b87cc]">JITTER RANGE</div>
                  <div className="text-lg font-mono-num font-bold text-[#d4c4fb] mt-1">
                    {data.safetySettings.jitterMinSec}s – {data.safetySettings.jitterMaxSec}s
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#130b29] border border-[rgba(167,139,250,0.2)]">
                  <div className="text-[10px] font-mono-num text-[#9b87cc]">SAME-STORY COOLDOWN</div>
                  <div className="text-lg font-mono-num font-bold text-[#f8f7fc] mt-1">
                    {data.safetySettings.sameStoryCooldownMin} min
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#130b29] border border-[rgba(167,139,250,0.2)]">
                  <div className="text-[10px] font-mono-num text-[#9b87cc]">NEAR-DUP BLOCK</div>
                  <div className="text-lg font-mono-num font-bold text-[#f4ca64] mt-1">
                    {data.safetySettings.nearDuplicateThreshold} cosine
                  </div>
                </div>
              </div>
            </div>

            {/* Closed-Loop Style Rules Editor */}
            <div className="lg:col-span-6 p-5 rounded-2xl bg-[#1b1035] border border-[rgba(167,139,250,0.22)] space-y-4">
              <div>
                <h2 className="text-sm font-bold text-[#f8f7fc] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#34d399]" /> Closed-Loop Style Memory ({data.stats.activeStyleRules} active)
                </h2>
                <p className="text-xs text-[#9b87cc] mt-0.5">
                  Injected automatically into every drafting prompt. Updated whenever editors promote feedback.
                </p>
              </div>

              <div className="space-y-2 max-h-72 overflow-y-auto">
                {data.styleRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="p-3 rounded-xl bg-[#130b29] border border-[rgba(167,139,250,0.2)] flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-[#251647] text-[#f4ca64]">
                          {rule.ruleType}
                        </span>
                        <span className="text-[10px] font-mono-num text-[#9b87cc]">
                          {rule.sourceFeedbackCount}× reinforced
                        </span>
                      </div>
                      <p
                        className={`text-xs ${
                          rule.active ? "text-[#f8f7fc]" : "text-[#9b87cc] line-through"
                        }`}
                      >
                        {rule.instruction}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => handleToggleRule(rule.id)}
                        className="text-[10px] font-mono-num px-2 py-1 rounded bg-[#251647] text-[#d4c4fb] cursor-pointer"
                      >
                        {rule.active ? "ON" : "OFF"}
                      </button>
                      <button
                        onClick={() => handleDeleteRule(rule.id)}
                        className="p-1 rounded text-[#fb7185]/70 hover:text-[#fb7185] cursor-pointer"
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
                  className="rounded-lg bg-[#130b29] border border-[rgba(167,139,250,0.25)] px-2.5 py-2 text-xs text-[#f8f7fc]"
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
                  className="flex-1 rounded-lg bg-[#130b29] border border-[rgba(167,139,250,0.25)] px-3 py-2 text-xs text-[#f8f7fc]"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-lg bg-[#f4ca64] text-[#130b29] font-bold text-xs cursor-pointer"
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
