# DEFAI Scope News Engine (`Project X`)

A lean, sub-30s automated crypto, DeFi, and AI news engine built for **@defaiscope** — engineered to beat Coinvo's News Engine on **latency**, **cost**, **visual quality**, and **editorial adherence**.

## Architecture

- **`packages/shared`** — Domain types, DEFAI Scope obsidian-purple/gold design tokens, deterministic keyword taxonomy, and Mhykhael's default style rules.
- **`packages/db`** — Production Supabase PostgreSQL + `pgvector` schema (`Drizzle ORM` + `migrations/0001_init_pgvector.sql`) plus a zero-config local JSON store (`.data/store.json`) for instant local runs.
- **`packages/graphics`** — Satori + Resvg `1200×675` PNG renderer for 4 branded DEFAI Scope templates:
  1. `ath-tier-list` (Live CoinGecko Distance from ATH Tier List)
  2. `breaking-headline` (Verified ticker bar + right-side country flag rule)
  3. `sector-movers` (DeFi / AI Agents 24h rotation)
  4. `tvl-milestone` (DeFiLlama TVL + fees + CoinGecko live price)
- **`apps/worker`** — 4-stage pipeline:
  - Stage 1: Multi-source RSS, Binance Announcements, Official Gov, and optional public X timeline ingestion.
  - Stage 2: Zero-cost deterministic CoinGecko `/coins/list` + keyword pre-filter and 6-hour local cosine deduplication.
  - Stage 3: Live CoinGecko + DeFiLlama enrichment and Satori PNG auto-rendering.
  - Stage 4: Tiered LLM drafting (Claude Haiku 4.5 / Gemini 2.5 Flash / DeepSeek V3.2) with **Closed-Loop Style Memory**, Telegram instant-approval alerts, and dual-mode Official X API v2 dispatch (1-click **Publish Now** override or jittered safety dispatch).
- **`apps/web`** — 5-tab Next.js App Router Terminal (`Queue`, `Live Stream`, `Auto-Graphics Studio`, `Sources & Filters`, `Settings & Safety`).

## Optional X reads

TwitterAPI.io has discontinued service. To use [Sorsa](https://api.sorsa.io/migrate-from-twitterapi-io) in Stage 1, supply a separate worker-side `SORSA_API_KEY` and a positive `SORSA_REQUEST_USD` estimate based on your plan. The old key is never reused. Each poll reads at most one page per enabled X account and keeps up to ten posts. The worker reserves the estimate before each attempt, including failed calls, rounded up to five decimal places. This estimate is local to the worker and can differ from billing. Stage 4 dispatch is unchanged.

## Quick Start

```bash
# 1. Copy environment template (all keys optional for local dry-run mode)
cp .env.example .env

# 2. Install dependencies
pnpm install

# 3. Run unit tests (filter, dedupe, style memory, account safety, Satori PNG)
pnpm --filter @defai/worker test

# 4. Generate a live CoinGecko -> PNG Distance from ATH Tier List card
pnpm graphics:demo

# 5. Start the 5-tab DEFAI Scope Web Terminal (http://localhost:3000)
pnpm dev:web

# 6. Run the 24/7 ingestion worker in a second terminal
pnpm dev:worker
```
