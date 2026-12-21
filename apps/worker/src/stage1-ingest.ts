import crypto from "node:crypto";
import type { Source, RawItem, SafetySettings } from "@defai/shared";

export interface IngestedRawCandidate {
  sourceId: string;
  sourceName: string;
  sourceTier: Source["tier"];
  externalId: string;
  url: string;
  title: string;
  body: string;
  publishedAt: string;
  detectedAt: string;
  ingestLagSec: number;
}

function stripTags(html: string): string {
  return html
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTag(block: string, tag: string): string {
  const match = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return match ? stripTags(match[1]) : "";
}

/**
 * Lightweight RSS/Atom parser with zero heavy XML dependencies.
 */
export function parseRssFeed(xml: string, source: Source): IngestedRawCandidate[] {
  const now = new Date();
  const itemMatches = xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) ?? [];
  const results: IngestedRawCandidate[] = [];

  for (const block of itemMatches.slice(0, 15)) {
    const title = extractTag(block, "title");
    if (!title) continue;

    let url = extractTag(block, "link");
    if (!url) {
      const hrefMatch = block.match(/<link[^>]+href=["']([^"']+)["']/i);
      if (hrefMatch) url = hrefMatch[1];
    }

    const body =
      extractTag(block, "description") ||
      extractTag(block, "summary") ||
      extractTag(block, "content");

    const pubRaw =
      extractTag(block, "pubDate") ||
      extractTag(block, "updated") ||
      extractTag(block, "published");
    const pubDate = pubRaw ? new Date(pubRaw) : now;
    const validPub = Number.isNaN(pubDate.getTime()) ? now : pubDate;
    const lagSec = Math.max(0, Math.round((now.getTime() - validPub.getTime()) / 1000));

    const externalId =
      extractTag(block, "guid") ||
      extractTag(block, "id") ||
      crypto.createHash("sha256").update(`${source.id}:${url || title}`).digest("hex").slice(0, 16);

    results.push({
      sourceId: source.id,
      sourceName: source.name,
      sourceTier: source.tier,
      externalId,
      url: url || source.urlOrHandle,
      title,
      body: body.slice(0, 800),
      publishedAt: validPub.toISOString(),
      detectedAt: now.toISOString(),
      ingestLagSec: lagSec,
    });
  }

  return results;
}

/**
 * Fetch Binance official announcements (Tier 1 listing/delisting wire).
 */
async function fetchBinanceAnnouncements(source: Source): Promise<IngestedRawCandidate[]> {
  const now = new Date();
  const res = await fetch(source.urlOrHandle, {
    headers: { "User-Agent": "DEFAIScopeNewsEngine/1.0" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Binance API HTTP ${res.status}`);
  const json = (await res.json()) as {
    data?: {
      catalogs?: Array<{
        articles?: Array<{ id: number; code: string; title: string; releaseDate: number }>;
      }>;
    };
  };

  const articles = json.data?.catalogs?.[0]?.articles ?? [];
  return articles.slice(0, 10).map((a) => {
    const pubDate = new Date(a.releaseDate || now.getTime());
    return {
      sourceId: source.id,
      sourceName: source.name,
      sourceTier: source.tier,
      externalId: `binance-${a.id}`,
      url: `https://www.binance.com/en/support/announcement/${a.code}`,
      title: a.title,
      body: `Official Binance Announcement: ${a.title}`,
      publishedAt: pubDate.toISOString(),
      detectedAt: now.toISOString(),
      ingestLagSec: Math.max(0, Math.round((now.getTime() - pubDate.getTime()) / 1000)),
    };
  });
}

/**
 * Fetch recent tweets for a monitored X handle via twitterapi.io ($0.15 / 1,000 tweets read).
 */
async function fetchXAccountViaTwitterApiIo(
  source: Source,
  safety: SafetySettings
): Promise<{ items: IngestedRawCandidate[]; costUsd: number }> {
  const apiKey = process.env.TWITTERAPI_IO_KEY;
  if (!apiKey) return { items: [], costUsd: 0 };
  if (safety.readSpendTodayUsd >= safety.dailyReadBudgetUsd) {
    return { items: [], costUsd: 0 };
  }

  const now = new Date();
  const handle = source.urlOrHandle.replace(/^@/, "");
  const res = await fetch(
    `https://api.twitterapi.io/twitter/user/last_tweets?userName=${encodeURIComponent(handle)}`,
    {
      headers: { "X-API-Key": apiKey },
      signal: AbortSignal.timeout(8000),
    }
  );
  if (!res.ok) throw new Error(`twitterapi.io HTTP ${res.status}`);

  const json = (await res.json()) as {
    tweets?: Array<{ id: string; text: string; url?: string; createdAt?: string }>;
  };
  const tweets = json.tweets ?? [];
  const costUsd = tweets.length * 0.00015;

  return { items: xItems(source, handle, tweets, now), costUsd };
}

type TimelinePost = { id: string; text: string; url?: string; createdAt?: string };

async function fetchSorsaPage(source: Source, key: string): Promise<IngestedRawCandidate[]> {
  const handle = source.urlOrHandle.replace(/^@/, "");
  const res = await fetch("https://api.sorsa.io/v3/user-tweets", {
    method: "POST",
    headers: { ApiKey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ username: handle, with_replies: false }),
    signal: AbortSignal.timeout(8000),
    redirect: "error",
  });
  if (!res.ok) throw new Error(`Sorsa HTTP ${res.status}`);
  const data = (await res.json()) as { tweets?: Array<{
    id?: string; full_text?: string; created_at?: string; is_reply?: boolean; retweeted_status?: unknown;
  }> };
  if (!Array.isArray(data?.tweets)) throw new Error("Missing Sorsa tweets array");
  const posts = new Map<string, TimelinePost>();
  for (const t of data.tweets) {
    if (!t || t.is_reply || t.retweeted_status || typeof t.id !== "string") continue;
    if (!/^\d+$/.test(t.id) || typeof t.full_text !== "string" || !t.full_text.trim()) continue;
    posts.set(t.id, { id: t.id, text: t.full_text, createdAt: t.created_at });
  }
  return xItems(source, handle, [...posts.values()], new Date());
}

function xItems(source: Source, handle: string, tweets: TimelinePost[], now: Date): IngestedRawCandidate[] {
  return tweets.slice(0, 10).map((t) => {
    const pubDate = t.createdAt ? new Date(t.createdAt) : now;
    const validPub = Number.isNaN(pubDate.getTime()) ? now : pubDate;
    return {
      sourceId: source.id,
      sourceName: source.name,
      sourceTier: source.tier,
      externalId: `x-${t.id}`,
      url: t.url || `https://x.com/${handle}/status/${t.id}`,
      title: t.text.split("\n")[0].slice(0, 220),
      body: t.text,
      publishedAt: validPub.toISOString(),
      detectedAt: now.toISOString(),
      ingestLagSec: Math.max(0, Math.round((now.getTime() - validPub.getTime()) / 1000)),
    };
  });
}

/**
 * Stage 1 orchestrator: polls up to 250+ enabled sources in controlled parallel batches
 * (concurrency = 20) to keep end-to-end detection strictly under 30 seconds.
 */
export async function ingestFromSources(
  sources: Source[],
  existingExternalIds: Set<string>,
  safety: SafetySettings,
  concurrency = 20
): Promise<{
  candidates: IngestedRawCandidate[];
  readCostUsd: number;
  sourceErrors: Array<{ sourceId: string; error: string }>;
}> {
  const enabled = sources.filter((s) => s.enabled);
  const candidates: IngestedRawCandidate[] = [];
  const sourceErrors: Array<{ sourceId: string; error: string }> = [];
  let readCostUsd = 0;

  let cursor = 0;
  const worker = async () => {
    while (cursor < enabled.length) {
      const source = enabled[cursor++];
      try {
        if (source.type === "rss" || source.type === "official") {
          const res = await fetch(source.urlOrHandle, {
            headers: { "User-Agent": "DEFAIScopeNewsEngine/1.0" },
            signal: AbortSignal.timeout(7000),
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const xml = await res.text();
          for (const item of parseRssFeed(xml, source)) {
            if (!existingExternalIds.has(item.externalId)) {
              candidates.push(item);
            }
          }
        } else if (source.type === "exchange_api") {
          const items = await fetchBinanceAnnouncements(source);
          for (const item of items) {
            if (!existingExternalIds.has(item.externalId)) {
              candidates.push(item);
            }
          }
        } else if (source.type === "x_account") {
          const key = process.env.SORSA_API_KEY?.trim();
          let items: IngestedRawCandidate[];
          if (key) {
            // Reserve before awaiting so parallel workers share the same per-run limit.
            const price = Number(process.env.SORSA_REQUEST_USD);
            const units = Math.ceil(price * 100000);
            if (!Number.isSafeInteger(units) || units <= 0) {
              throw new Error("Set a positive SORSA_REQUEST_USD for the read budget");
            }
            const next = Math.round(readCostUsd * 100000) + units;
            const available = Math.floor(safety.dailyReadBudgetUsd * 100000)
              - Math.ceil(safety.readSpendTodayUsd * 100000);
            if (!Number.isSafeInteger(available) || next > available) continue;
            readCostUsd = next / 100000;
            items = await fetchSorsaPage(source, key);
          } else {
            const legacy = await fetchXAccountViaTwitterApiIo(source, safety);
            readCostUsd += legacy.costUsd;
            items = legacy.items;
          }
          for (const item of items) {
            if (!existingExternalIds.has(item.externalId)) {
              candidates.push(item);
            }
          }
        }
      } catch (err) {
        sourceErrors.push({
          sourceId: source.id,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
  };

  const poolSize = Math.min(concurrency, Math.max(1, enabled.length));
  await Promise.all(Array.from({ length: poolSize }, () => worker()));

  return { candidates, readCostUsd, sourceErrors };
}

export function buildRawItemRecord(
  candidate: IngestedRawCandidate,
  overrides: Pick<RawItem, "matchedCoinIds" | "matchedKeywords" | "filterStatus" | "dropReason" | "storyId">
): RawItem {
  return {
    id: `raw-${crypto.randomUUID().slice(0, 10)}`,
    ...candidate,
    ...overrides,
  };
}
