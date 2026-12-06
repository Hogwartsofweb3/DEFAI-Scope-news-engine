import crypto from "node:crypto";
import type {
  CoinCacheEntry,
  GraphicTemplateId,
  MarketSnapshot,
  Story,
} from "@defai/shared";
import { renderGraphicCard } from "@defai/graphics";

function getCoinGeckoConfig() {
  const apiKey = process.env.COINGECKO_API_KEY;
  const isPro = process.env.COINGECKO_API_TIER === "pro";
  const baseUrl = isPro
    ? "https://pro-api.coingecko.com/api/v3"
    : "https://api.coingecko.com/api/v3";
  const headers: Record<string, string> = { Accept: "application/json" };
  if (apiKey) {
    headers[isPro ? "x-cg-pro-api-key" : "x-cg-demo-api-key"] = apiKey;
  }
  return { baseUrl, headers };
}

/**
 * Refresh CoinGecko /coins/markets top 250 + /search/trending into coin_cache (run every 24h).
 */
export async function refreshCoinGeckoCache(): Promise<CoinCacheEntry[]> {
  const { baseUrl, headers } = getCoinGeckoConfig();
  const now = new Date().toISOString();

  const [marketsRes, trendingRes] = await Promise.all([
    fetch(
      `${baseUrl}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=150&page=1`,
      { headers, signal: AbortSignal.timeout(10_000) }
    ),
    fetch(`${baseUrl}/search/trending`, {
      headers,
      signal: AbortSignal.timeout(10_000),
    }).catch(() => null),
  ]);

  if (!marketsRes.ok) {
    throw new Error(`CoinGecko markets HTTP ${marketsRes.status}`);
  }

  const markets = (await marketsRes.json()) as Array<{
    id: string;
    symbol: string;
    name: string;
    market_cap_rank: number | null;
  }>;

  const trendingIds = new Set<string>();
  if (trendingRes && trendingRes.ok) {
    const tJson = (await trendingRes.json()) as {
      coins?: Array<{ item?: { id?: string } }>;
    };
    for (const c of tJson.coins ?? []) {
      if (c.item?.id) trendingIds.add(c.item.id);
    }
  }

  return markets.map((m) => ({
    coinId: m.id,
    symbol: m.symbol.toLowerCase(),
    name: m.name,
    isTrending: trendingIds.has(m.id),
    marketCapRank: m.market_cap_rank,
    updatedAt: now,
  }));
}

/**
 * Fetch live market verification data from CoinGecko /coins/markets.
 */
export async function fetchCoinGeckoMarkets(
  coinIds: string[],
  storyId: string | null = null
): Promise<MarketSnapshot[]> {
  if (coinIds.length === 0) return [];
  const { baseUrl, headers } = getCoinGeckoConfig();
  const idsParam = coinIds.slice(0, 12).join(",");

  const res = await fetch(
    `${baseUrl}/coins/markets?vs_currency=usd&ids=${encodeURIComponent(idsParam)}&order=market_cap_desc`,
    { headers, signal: AbortSignal.timeout(8000) }
  );
  if (!res.ok) {
    throw new Error(`CoinGecko /coins/markets HTTP ${res.status}`);
  }

  const rows = (await res.json()) as Array<{
    id: string;
    symbol: string;
    name: string;
    current_price: number;
    ath: number;
    ath_change_percentage: number;
    market_cap: number;
    total_volume: number;
    price_change_percentage_24h: number | null;
    image?: string;
  }>;

  const now = new Date().toISOString();
  return rows.map((r) => ({
    id: `snap-${crypto.randomUUID().slice(0, 8)}`,
    storyId,
    coinId: r.id,
    symbol: r.symbol.toUpperCase(),
    name: r.name,
    currentPrice: r.current_price,
    ath: r.ath,
    athChangePct: r.ath_change_percentage,
    marketCap: r.market_cap,
    volume24h: r.total_volume,
    change24h: r.price_change_percentage_24h ?? 0,
    image: r.image,
    fetchedAt: now,
  }));
}

/**
 * Fetch DeFiLlama protocol TVL for on-chain verification (free API, no key required).
 */
export async function fetchDefiLlamaProtocol(protocolSlug: string): Promise<{
  protocolName: string;
  tvlUsd: number;
  tvlChange24h: number;
} | null> {
  try {
    const res = await fetch(
      `https://api.llama.fi/protocol/${encodeURIComponent(protocolSlug)}`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      name?: string;
      tvl?: Array<{ totalLiquidityUSD?: number }>;
    };
    const series = json.tvl ?? [];
    if (series.length === 0) return null;
    const latest = series[series.length - 1]?.totalLiquidityUSD ?? 0;
    const prev = series[series.length - 2]?.totalLiquidityUSD ?? latest;
    const delta = prev > 0 ? ((latest - prev) / prev) * 100 : 0;
    return {
      protocolName: json.name ?? protocolSlug,
      tvlUsd: latest,
      tvlChange24h: Number(delta.toFixed(2)),
    };
  } catch {
    return null;
  }
}

/**
 * Stage 3: Enrich story with live CoinGecko + DeFiLlama data and render a branded DEFAI Scope PNG.
 */
export async function enrichAndRenderStory(story: Story): Promise<{
  snapshots: MarketSnapshot[];
  template: GraphicTemplateId;
  graphicPayload: Record<string, unknown>;
  graphicDataUrl: string | null;
  renderMs: number;
}> {
  let snapshots: MarketSnapshot[] = [];
  try {
    snapshots = await fetchCoinGeckoMarkets(story.matchedCoinIds, story.id);
  } catch {
    // Non-fatal: continue even if CoinGecko rate-limits or is offline
  }

  const primary = snapshots[0];
  const timestampLabel = `${new Date().toISOString().slice(11, 16)} UTC · LIVE COINGECKO`;

  let template: GraphicTemplateId = "breaking-headline";
  let graphicPayload: Record<string, unknown> = {
    opener: story.urgent ? "BREAKING" : "JUST IN",
    headline: story.canonicalTitle,
    subline: story.summary.slice(0, 140),
    category: story.category,
    timestampLabel,
    ticker: primary
      ? {
          symbol: primary.symbol,
          price: primary.currentPrice,
          change24h: primary.change24h,
          marketCap: primary.marketCap,
        }
      : undefined,
  };

  if (story.storyType === "sector_move" && snapshots.length >= 2) {
    template = "sector-movers";
    const avgChange =
      snapshots.reduce((acc, s) => acc + s.change24h, 0) / snapshots.length;
    graphicPayload = {
      title: story.canonicalTitle.slice(0, 56),
      sectorName: story.category,
      sectorChange24h: avgChange,
      timestampLabel,
      movers: snapshots.slice(0, 5).map((s) => ({
        symbol: s.symbol,
        name: s.name,
        price: s.currentPrice,
        change24h: s.change24h,
        volume24h: s.volume24h,
      })),
    };
  }

  try {
    const rendered = await renderGraphicCard(template, graphicPayload);
    return {
      snapshots,
      template,
      graphicPayload,
      graphicDataUrl: rendered.dataUrl,
      renderMs: rendered.renderMs,
    };
  } catch {
    return {
      snapshots,
      template,
      graphicPayload,
      graphicDataUrl: null,
      renderMs: 0,
    };
  }
}
