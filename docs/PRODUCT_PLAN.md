# DEFAI Scope News Engine — Product Plan & Progress Tracker

**Repository:** `https://github.com/Hogwartsofweb3/DEFAI-Scope-news-engine`

## Stage 0 — Discovery, Audit & Architecture Foundation
- [x] Audit Coinvo News Engine walkthrough video & 11-page teardown PDF
- [x] Lock in DEFAI Scope technical stack, design tokens, 4 auto-graphic templates, and 5-tab UI blueprint
- [x] Initialize `pnpm` TypeScript monorepo (`packages/shared`, `packages/db`, `packages/graphics`, `apps/worker`, `apps/web`)
- [x] Configure `.env.example`, `.gitignore`, root scripts, and `README.md`
- [ ] Initialize Git repository, link `origin` to `DEFAI-Scope-news-engine`, and push sequential milestone commits

## Stage 1 — Database Schema, Persistence & Seed Playbook
- [x] Author production Supabase PostgreSQL + `pgvector` Drizzle schema (`10` tables + HNSW cosine index)
- [x] Author SQL migration (`packages/db/migrations/0001_init_pgvector.sql`)
- [x] Build zero-config local JSON persistence store (`.data/store.json`)
- [x] Pre-seed DEFAI Scope sources, 60+ deterministic DeFi/AI/Macro keywords, safety settings, and Mhykhael's 5 editorial style rules
- [ ] Connect live Supabase `DATABASE_URL` and execute `0001_init_pgvector.sql`
- [ ] Add live PostgreSQL repository adapter alongside local JSON fallback

## Stage 2 — Branded Auto-Graphics Engine (Satori + Resvg)
- [x] Bundle offline-safe `Plus Jakarta Sans` & `JetBrains Mono` fonts for Satori
- [x] Build 4 branded `1200×675` templates (`ath-tier-list`, `breaking-headline`, `sector-movers`, `tvl-milestone`)
- [x] Build live CLI demo (`pnpm graphics:demo`) and verify `1200×675` PNG output
- [ ] Add DEFAI Scope official SVG logo mark & token icon badges into Satori templates
- [ ] Wire optional Supabase Storage / Cloudflare R2 upload for persistent graphic URLs

## Stage 3 — Ingestion, Deterministic Pre-Filter & Local Deduplication (`apps/worker`)
- [x] Build Stage 1 parallel ingesters (RSS/Atom, Official Gov, Binance Announcements API, `twitterapi.io`)
- [x] Build Stage 2A zero-cost deterministic pre-filter (CoinGecko `/coins/list` cache + keyword taxonomy + Tier 1/2/3)
- [x] Build Stage 2B 6-hour local cosine deduplication
- [x] Build Stage 3 live CoinGecko `/coins/markets` + DeFiLlama `/protocol` enrichment & auto-graphic trigger
- [ ] Add Bybit, OKX, Coinbase, and Upbit exchange announcement ingesters
- [ ] Add real-time Telegram channel wire listener (GramJS / Telethon)
- [ ] Add optional `@huggingface/transformers` (`paraphrase-multilingual-MiniLM-L12-v2`) cross-lingual dedupe toggle

## Stage 4 — Closed-Loop Drafting, Telegram Approval & Safe X Dispatch
- [x] Build tiered LLM drafter (Claude Haiku 4.5 / Gemini 2.5 Flash / DeepSeek V3.2 / deterministic fallback)
- [x] Build Closed-Loop Style Memory auto-promoting editor diffs & notes into `style_rules`
- [x] Build Telegram Instant-Approval alert sender with inline buttons
- [x] Build dual-mode Official X API v2 OAuth 1.0a dispatcher (safety caps, jitter, cooldown, near-dup block, + Publish Now override)
- [ ] Add Telegram webhook/polling callback handler for 1-tap mobile execution
- [ ] Add native X media upload for auto-rendered PNGs
- [ ] Connect Upstash Redis for persistent distributed jitter queues

## Stage 5 — 5-Tab DEFAI Scope Web Terminal (`apps/web`)
- [x] Build Obsidian-Purple / Warm Gold / Soft Lavender Next.js App Router shell & 5-tab navigation
- [x] Build Queue, Live Stream, Auto-Graphics Studio, Sources & Filters, and Settings & Safety tabs + 6 API routes
- [x] Verify clean `pnpm build:web` production build + `5/5` worker/graphics tests
- [ ] Add Supabase Auth login (Editor / Admin roles)
- [ ] Add Benchmark & Cost sparkline cards inside Settings

## Stage 6 — Live Deployment, End-to-End Dry Run & Launch
- [ ] Deploy `apps/web` to Vercel
- [ ] Deploy `apps/worker` 24/7 daemon to Railway / Fly.io / Hetzner VPS
- [ ] Run 48-hour live dry-run (`X_LIVE_POSTING=false`) verifying `<30s` detection & `>75%` approval rate
- [ ] Flip master kill switch to `LIVE POSTING: ON` for `@defaiscope`
