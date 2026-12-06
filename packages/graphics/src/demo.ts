import fs from "node:fs";
import path from "node:path";
import { renderGraphicCard } from "./renderer.js";
import type { AthTierListPayload } from "@defai/shared";

/**
 * Live demo script: fetches real /coins/markets data from CoinGecko (or falls back
 * to a realistic snapshot if offline) and renders the DEFAI Scope ATH Tier List PNG.
 */
async function runDemo() {
  const coinIds = [
    "bitcoin",
    "ethereum",
    "solana",
    "aave",
    "chainlink",
    "bittensor",
    "render-token",
    "near",
    "hyperliquid",
    "pendle",
  ];

  let items: AthTierListPayload["items"] = [];
  let sourceLabel = "LIVE · COINGECKO /COINS/MARKETS";

  try {
    const apiKey = process.env.COINGECKO_API_KEY;
    const baseUrl =
      process.env.COINGECKO_API_TIER === "pro"
        ? "https://pro-api.coingecko.com/api/v3"
        : "https://api.coingecko.com/api/v3";
    const headers: Record<string, string> = { Accept: "application/json" };
    if (apiKey) {
      headers[
        process.env.COINGECKO_API_TIER === "pro"
          ? "x-cg-pro-api-key"
          : "x-cg-demo-api-key"
      ] = apiKey;
    }

    const res = await fetch(
      `${baseUrl}/coins/markets?vs_currency=usd&ids=${coinIds.join(",")}&order=market_cap_desc`,
      { headers, signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) throw new Error(`CoinGecko HTTP ${res.status}`);
    const data = (await res.json()) as Array<{
      symbol: string;
      name: string;
      current_price: number;
      ath: number;
      ath_change_percentage: number;
      market_cap: number;
      image?: string;
    }>;

    items = data.map((c) => ({
      symbol: c.symbol,
      name: c.name,
      currentPrice: c.current_price,
      ath: c.ath,
      athChangePct: c.ath_change_percentage,
      marketCap: c.market_cap,
      image: c.image,
    }));
  } catch {
    sourceLabel = "SNAPSHOT FALLBACK · COINGECKO FORMAT";
    items = [
      { symbol: "HYPE", name: "Hyperliquid", currentPrice: 28.4, ath: 35.02, athChangePct: -18.9, marketCap: 9.4e9 },
      { symbol: "TAO", name: "Bittensor", currentPrice: 542.1, ath: 757.6, athChangePct: -28.4, marketCap: 4.0e9 },
      { symbol: "BTC", name: "Bitcoin", currentPrice: 56500, ath: 126000, athChangePct: -55.2, marketCap: 1.12e12 },
      { symbol: "SOL", name: "Solana", currentPrice: 142.3, ath: 293.3, athChangePct: -51.5, marketCap: 68.5e9 },
      { symbol: "ETH", name: "Ethereum", currentPrice: 2410, ath: 4878, athChangePct: -50.6, marketCap: 290e9 },
      { symbol: "LINK", name: "Chainlink", currentPrice: 14.8, ath: 52.7, athChangePct: -71.9, marketCap: 9.2e9 },
      { symbol: "AAVE", name: "Aave", currentPrice: 198.4, ath: 661.7, athChangePct: -70.0, marketCap: 3.0e9 },
      { symbol: "NEAR", name: "NEAR", currentPrice: 3.85, ath: 20.44, athChangePct: -81.2, marketCap: 4.5e9 },
    ];
  }

  const payload: AthTierListPayload = {
    title: "Tier List: Distance From All-Time High",
    subtitle: "Major DeFi, AI & L1 assets ranked by live drawdown from CoinGecko ATH",
    timestampLabel: `${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC · ${sourceLabel}`,
    items,
  };

  const rendered = await renderGraphicCard("ath-tier-list", payload);
  const outDir = path.resolve(process.cwd(), "out");
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, "ath-tier-list-demo.png");
  fs.writeFileSync(outPath, rendered.pngBuffer);
  console.log(
    `Rendered ${outPath} (${rendered.width}x${rendered.height}, ${(rendered.pngBuffer.length / 1024).toFixed(1)} KB) in ${rendered.renderMs}ms`
  );
}

runDemo().catch((err) => {
  console.error(err);
  process.exit(1);
});
