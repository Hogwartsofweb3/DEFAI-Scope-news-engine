import { NextResponse } from "next/server";
import { renderGraphicCard } from "@defai/graphics";
import { fetchCoinGeckoMarkets } from "@defai/worker/coingecko";
import type { AthTierListPayload, GraphicTemplateId } from "@defai/shared";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      template: GraphicTemplateId;
      payload?: Record<string, unknown>;
      fetchLiveCoinGecko?: boolean;
      coinIds?: string[];
    };

    let finalPayload: Record<string, unknown> = body.payload ?? {};

    // Live CoinGecko hydration for ATH Tier List or Sector Movers
    if (body.fetchLiveCoinGecko && body.template === "ath-tier-list") {
      const ids =
        body.coinIds && body.coinIds.length > 0
          ? body.coinIds
          : [
              "bitcoin",
              "ethereum",
              "solana",
              "hyperliquid",
              "bittensor",
              "aave",
              "chainlink",
              "near",
              "render-token",
              "pendle",
            ];

      try {
        const live = await fetchCoinGeckoMarkets(ids);
        if (live.length > 0) {
          const athPayload: AthTierListPayload = {
            title:
              (finalPayload.title as string) ||
              "Tier List: Distance From All-Time High",
            subtitle:
              (finalPayload.subtitle as string) ||
              "Live drawdown from ATH pulled directly via CoinGecko /coins/markets",
            timestampLabel: `${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC · LIVE COINGECKO`,
            items: live.map((m) => ({
              symbol: m.symbol,
              name: m.name,
              currentPrice: m.currentPrice,
              ath: m.ath,
              athChangePct: m.athChangePct,
              marketCap: m.marketCap,
            })),
          };
          finalPayload = athPayload as unknown as Record<string, unknown>;
        }
      } catch {
        // Keep user/fallback payload if CoinGecko is unreachable
      }
    }

    const rendered = await renderGraphicCard(body.template, finalPayload);
    return NextResponse.json({
      ok: true,
      dataUrl: rendered.dataUrl,
      width: rendered.width,
      height: rendered.height,
      renderMs: rendered.renderMs,
      payload: finalPayload,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
