import crypto from "node:crypto";
import type { DispatchMode, Draft, SafetySettings } from "@defai/shared";
import { computeLocalEmbedding, cosineSimilarity } from "./stage2-filter-dedupe.js";

export interface SafetyCheckResult {
  allowed: boolean;
  reason: string | null;
  jitterDelaySec: number;
}

/**
 * Enforce all Account Safety rules before publishing to X:
 * - Master live posting kill switch (unless dry-run)
 * - Daily post cap
 * - Near-duplicate text similarity check against recently published posts
 * - Same-story cooldown timer
 * - Randomized jitter delay (bypassed when editor selects "immediate" override)
 */
export function evaluateAccountSafety(
  draft: Draft,
  publishedDrafts: Draft[],
  safety: SafetySettings,
  mode: DispatchMode
): SafetyCheckResult {
  if (safety.postsToday >= safety.dailyPostCap) {
    return {
      allowed: false,
      reason: `Daily post cap reached (${safety.postsToday}/${safety.dailyPostCap}).`,
      jitterDelaySec: 0,
    };
  }

  const candidateText = (draft.editedCopy ?? draft.originalCopy).trim();
  const candidateVec = computeLocalEmbedding(candidateText);
  const cooldownCutoff = Date.now() - safety.sameStoryCooldownMin * 60_000;

  for (const prev of publishedDrafts) {
    if (prev.id === draft.id) continue;

    // Same-story cooldown
    if (
      prev.storyId === draft.storyId &&
      prev.publishedAt &&
      new Date(prev.publishedAt).getTime() >= cooldownCutoff
    ) {
      return {
        allowed: false,
        reason: `Same-story cooldown active (${safety.sameStoryCooldownMin}m window).`,
        jitterDelaySec: 0,
      };
    }

    // Near-duplicate text block
    const prevText = (prev.editedCopy ?? prev.originalCopy).trim();
    const sim = cosineSimilarity(candidateVec, computeLocalEmbedding(prevText));
    if (sim >= safety.nearDuplicateThreshold) {
      return {
        allowed: false,
        reason: `Blocked by near-duplicate filter (similarity ${sim.toFixed(2)} >= ${safety.nearDuplicateThreshold}).`,
        jitterDelaySec: 0,
      };
    }
  }

  const jitterDelaySec =
    mode === "immediate"
      ? 0
      : Math.floor(
          safety.jitterMinSec +
            Math.random() * Math.max(1, safety.jitterMaxSec - safety.jitterMinSec)
        );

  return { allowed: true, reason: null, jitterDelaySec };
}

/**
 * Push an instant approval alert to a private Telegram group with inline buttons.
 */
export async function sendTelegramDraftAlert(draft: Draft): Promise<{ sent: boolean; message?: string }> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    return { sent: false, message: "TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID not configured." };
  }

  const text = [
    `${draft.urgent ? "🚨 URGENT DRAFT" : "📰 NEW DRAFT"} · Score ${draft.score.toFixed(1)}`,
    "",
    draft.editedCopy ?? draft.originalCopy,
    "",
    draft.sourceUrls[0] ? `Source: ${draft.sourceUrls[0]}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const replyMarkup = {
    inline_keyboard: [
      [
        { text: "⚡ Publish Now", callback_data: `pub_now:${draft.id}` },
        { text: "⏱ Publish + Jitter", callback_data: `pub_jitter:${draft.id}` },
      ],
      [{ text: "❌ Reject", callback_data: `reject:${draft.id}` }],
    ],
  };

  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      reply_markup: replyMarkup,
      disable_web_page_preview: true,
    }),
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    return { sent: false, message: `Telegram HTTP ${res.status}` };
  }
  return { sent: true };
}

function percentEncode(str: string): string {
  return encodeURIComponent(str).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function buildOAuth1Header(
  method: string,
  url: string,
  creds: { apiKey: string; apiSecret: string; accessToken: string; accessSecret: string }
): string {
  const oauthParams: Record<string, string> = {
    oauth_consumer_key: creds.apiKey,
    oauth_nonce: crypto.randomBytes(16).toString("hex"),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_token: creds.accessToken,
    oauth_version: "1.0",
  };

  const paramString = Object.keys(oauthParams)
    .sort()
    .map((k) => `${percentEncode(k)}=${percentEncode(oauthParams[k])}`)
    .join("&");

  const baseString = `${method.toUpperCase()}&${percentEncode(url)}&${percentEncode(paramString)}`;
  const signingKey = `${percentEncode(creds.apiSecret)}&${percentEncode(creds.accessSecret)}`;
  const signature = crypto
    .createHmac("sha1", signingKey)
    .update(baseString)
    .digest("base64");

  oauthParams.oauth_signature = signature;

  return (
    "OAuth " +
    Object.keys(oauthParams)
      .sort()
      .map((k) => `${percentEncode(k)}="${percentEncode(oauthParams[k])}"`)
      .join(", ")
  );
}

/**
 * Official X API v2 Dispatcher (Publishing ONLY — $0.015/post).
 * Respects `safety.livePostingEnabled` and `X_LIVE_POSTING=true`; otherwise runs in safe dry-run mode.
 */
export async function dispatchDraftToX(
  draft: Draft,
  publishedDrafts: Draft[],
  safety: SafetySettings,
  mode: DispatchMode = "immediate"
): Promise<{
  ok: boolean;
  dryRun: boolean;
  xPostId: string | null;
  jitterDelaySec: number;
  error: string | null;
}> {
  const check = evaluateAccountSafety(draft, publishedDrafts, safety, mode);
  if (!check.allowed) {
    return {
      ok: false,
      dryRun: true,
      xPostId: null,
      jitterDelaySec: 0,
      error: check.reason,
    };
  }

  const text = (draft.editedCopy ?? draft.originalCopy).trim();
  const isLive =
    safety.livePostingEnabled &&
    process.env.X_LIVE_POSTING === "true" &&
    Boolean(
      process.env.X_API_KEY &&
        process.env.X_API_SECRET &&
        process.env.X_ACCESS_TOKEN &&
        process.env.X_ACCESS_SECRET
    );

  if (!isLive) {
    return {
      ok: true,
      dryRun: true,
      xPostId: `dryrun-${crypto.randomUUID().slice(0, 10)}`,
      jitterDelaySec: check.jitterDelaySec,
      error: null,
    };
  }

  const endpoint = "https://api.twitter.com/2/tweets";
  const authHeader = buildOAuth1Header("POST", endpoint, {
    apiKey: process.env.X_API_KEY!,
    apiSecret: process.env.X_API_SECRET!,
    accessToken: process.env.X_ACCESS_TOKEN!,
    accessSecret: process.env.X_ACCESS_SECRET!,
  });

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ text }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    const errBody = await res.text();
    return {
      ok: false,
      dryRun: false,
      xPostId: null,
      jitterDelaySec: check.jitterDelaySec,
      error: `X API v2 HTTP ${res.status}: ${errBody.slice(0, 180)}`,
    };
  }

  const json = (await res.json()) as { data?: { id?: string } };
  return {
    ok: true,
    dryRun: false,
    xPostId: json.data?.id ?? null,
    jitterDelaySec: check.jitterDelaySec,
    error: null,
  };
}
