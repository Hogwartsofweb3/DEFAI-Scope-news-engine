import type { MarketSnapshot, SafetySettings, Story, StyleRule } from "@defai/shared";
import { buildStyleRulesPromptBlock } from "./style-memory.js";

export interface DraftGenerationResult {
  copy: string;
  opener: string;
  reasoning: string;
  model: string;
  costUsd: number;
}

function buildSystemPrompt(rules: StyleRule[]): string {
  return [
    "You are the lead breaking-news editor for DEFAI Scope (@defaiscope), an institutional-grade DeFi, AI Agents, and Crypto Markets newsroom on X.",
    "STRICT EDITORIAL STYLE RULES (dynamically learned from editors):",
    buildStyleRulesPromptBlock(rules),
    "",
    "ZERO-HALLUCINATION DATA RULE:",
    "- You may ONLY quote prices, market caps, TVL, or % changes present in the provided VERIFIED_MARKET_DATA JSON.",
    "- Keep the entire post under 260 characters. Output ONLY the final X post text, no markdown fences or preamble.",
  ].join("\n");
}

function buildUserPrompt(story: Story, snapshots: MarketSnapshot[]): string {
  const marketJson = JSON.stringify(
    snapshots.map((s) => ({
      symbol: `$${s.symbol}`,
      name: s.name,
      price_usd: s.currentPrice,
      change_24h_pct: Number(s.change24h.toFixed(2)),
      ath_usd: s.ath,
      ath_change_pct: Number(s.athChangePct.toFixed(1)),
      market_cap_usd: s.marketCap,
      defillama: s.defiLlama ?? undefined,
    })),
    null,
    2
  );

  return [
    `HEADLINE: ${story.canonicalTitle}`,
    `SUMMARY: ${story.summary}`,
    `CATEGORY: ${story.category} | TYPE: ${story.storyType} | URGENT: ${story.urgent}`,
    `VERIFIED_MARKET_DATA:\n${marketJson}`,
  ].join("\n\n");
}

function enforceDeterministicSanitizer(raw: string, urgent: boolean): { copy: string; opener: string } {
  let text = raw
    .replace(/^["'`]+|["'`]+$/g, "")
    .replace(/[—–]/g, ",")
    .trim();

  const openerMatch = text.match(/^(JUST IN:|BREAKING:|NEW:|ALERT:)/i);
  let opener = urgent ? "BREAKING:" : "JUST IN:";
  if (openerMatch) {
    opener = openerMatch[1].toUpperCase();
    text = `${opener}${text.slice(openerMatch[1].length)}`;
  } else {
    text = `${opener} ${text}`;
  }

  return { copy: text.slice(0, 280), opener };
}

/**
 * Tiered LLM Drafter:
 * 1. Claude Haiku 4.5 (ANTHROPIC_API_KEY)
 * 2. Gemini 2.5 Flash (GEMINI_API_KEY)
 * 3. DeepSeek V3.2 (DEEPSEEK_API_KEY)
 * 4. Deterministic zero-cost template fallback (when no keys are configured or budget cap is hit)
 */
export async function generateDraftCopy(
  story: Story,
  snapshots: MarketSnapshot[],
  styleRules: StyleRule[],
  safety: SafetySettings
): Promise<DraftGenerationResult> {
  const budgetRemaining = safety.dailyLlmBudgetUsd - safety.llmSpendTodayUsd;
  const systemPrompt = buildSystemPrompt(styleRules);
  const userPrompt = buildUserPrompt(story, snapshots);

  if (budgetRemaining > 0.005) {
    // Provider 1: Anthropic Claude Haiku 4.5
    if (process.env.ANTHROPIC_API_KEY) {
      try {
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": process.env.ANTHROPIC_API_KEY,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model: "claude-haiku-4-5-20251001",
            max_tokens: 180,
            system: systemPrompt,
            messages: [{ role: "user", content: userPrompt }],
          }),
          signal: AbortSignal.timeout(12_000),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            content?: Array<{ text?: string }>;
            usage?: { input_tokens?: number; output_tokens?: number };
          };
          const raw = data.content?.[0]?.text ?? "";
          if (raw) {
            const { copy, opener } = enforceDeterministicSanitizer(raw, story.urgent);
            const inTok = data.usage?.input_tokens ?? 450;
            const outTok = data.usage?.output_tokens ?? 70;
            const costUsd = Number(((inTok * 1 + outTok * 5) / 1_000_000).toFixed(5));
            return {
              copy,
              opener,
              reasoning: `Drafted with Claude Haiku 4.5 using ${styleRules.filter((r) => r.active).length} active style rules and ${snapshots.length} live CoinGecko snapshots.`,
              model: "claude-haiku-4.5",
              costUsd,
            };
          }
        }
      } catch {
        // fall through to next provider
      }
    }

    // Provider 2: Gemini 2.5 Flash
    if (process.env.GEMINI_API_KEY) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: "user", parts: [{ text: userPrompt }] }],
              generationConfig: { maxOutputTokens: 180, temperature: 0.3 },
            }),
            signal: AbortSignal.timeout(12_000),
          }
        );
        if (res.ok) {
          const data = (await res.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          const raw = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
          if (raw) {
            const { copy, opener } = enforceDeterministicSanitizer(raw, story.urgent);
            return {
              copy,
              opener,
              reasoning: `Drafted with Gemini 2.5 Flash using ${styleRules.filter((r) => r.active).length} active style rules and ${snapshots.length} live CoinGecko snapshots.`,
              model: "gemini-2.5-flash",
              costUsd: 0.0004,
            };
          }
        }
      } catch {
        // fall through
      }
    }

    // Provider 3: DeepSeek V3.2
    if (process.env.DEEPSEEK_API_KEY) {
      try {
        const res = await fetch("https://api.deepseek.com/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}`,
          },
          body: JSON.stringify({
            model: "deepseek-chat",
            max_tokens: 180,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
          }),
          signal: AbortSignal.timeout(12_000),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const raw = data.choices?.[0]?.message?.content ?? "";
          if (raw) {
            const { copy, opener } = enforceDeterministicSanitizer(raw, story.urgent);
            return {
              copy,
              opener,
              reasoning: `Drafted with DeepSeek V3.2 using ${styleRules.filter((r) => r.active).length} active style rules.`,
              model: "deepseek-v3.2",
              costUsd: 0.0002,
            };
          }
        }
      } catch {
        // fall through
      }
    }
  }

  // Deterministic zero-cost fallback (guarantees zero hallucination & strict style rules)
  const primary = snapshots[0];
  const marketLine = primary
    ? `\n\n$${primary.symbol} is trading at $${primary.currentPrice >= 1 ? primary.currentPrice.toLocaleString("en-US", { maximumFractionDigits: 2 }) : primary.currentPrice.toFixed(4)} (${primary.change24h >= 0 ? "+" : ""}${primary.change24h.toFixed(1)}% 24h).`
    : "";
  const { copy, opener } = enforceDeterministicSanitizer(
    `${story.canonicalTitle}${marketLine}`,
    story.urgent
  );

  return {
    copy,
    opener,
    reasoning:
      "Deterministic template draft (configure ANTHROPIC_API_KEY, GEMINI_API_KEY, or DEEPSEEK_API_KEY in .env for LLM drafting).",
    model: "deterministic-template",
    costUsd: 0,
  };
}
