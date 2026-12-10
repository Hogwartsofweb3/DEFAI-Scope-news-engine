import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { engineStore } from "@defai/db";
import type { Source, SourceTier, SourceType } from "@defai/shared";

export const dynamic = "force-dynamic";

function parseBulkSourceLine(
  line: string,
  defaultTier: SourceTier,
  defaultCategory: string
): Omit<Source, "id"> | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) return null;

  // Support CSV: "Name, url_or_handle, tier(optional)" OR plain URL / @handle
  const parts = trimmed.split(",").map((p) => p.trim()).filter(Boolean);
  let name = "";
  let rawTarget = parts[0];
  let tier: SourceTier = defaultTier;

  if (parts.length >= 2) {
    name = parts[0];
    rawTarget = parts[1];
    const parsedTier = Number(parts[2]);
    if (parsedTier === 1 || parsedTier === 2 || parsedTier === 3) {
      tier = parsedTier;
    }
  }

  let type: SourceType = "rss";
  let urlOrHandle = rawTarget;

  // Detect X / Twitter handle or URL
  const xUrlMatch = rawTarget.match(/^https?:\/\/(?:www\.)?(?:x\.com|twitter\.com)\/([A-Za-z0-9_]+)/i);
  if (xUrlMatch) {
    type = "x_account";
    urlOrHandle = xUrlMatch[1];
    if (!name) name = `@${urlOrHandle}`;
  } else if (rawTarget.startsWith("@")) {
    type = "x_account";
    urlOrHandle = rawTarget.slice(1);
    if (!name) name = rawTarget;
  } else if (/^https?:\/\//i.test(rawTarget)) {
    const lower = rawTarget.toLowerCase();
    if (lower.includes("sec.gov") || lower.includes("federalreserve.gov") || lower.includes("cftc.gov") || lower.includes("ecb.europa.eu")) {
      type = "official";
    } else if (lower.includes("binance.com/bapi") || lower.includes("bybit") || lower.includes("okx")) {
      type = "exchange_api";
    } else {
      type = "rss";
    }
    if (!name) {
      try {
        name = new URL(rawTarget).hostname.replace(/^www\./, "");
      } catch {
        name = rawTarget.slice(0, 32);
      }
    }
  } else {
    // Plain bare handle (e.g. "VitalikButerin")
    type = "x_account";
    urlOrHandle = rawTarget.replace(/^@/, "");
    if (!name) name = `@${urlOrHandle}`;
  }

  return {
    name,
    type,
    urlOrHandle,
    tier,
    category: defaultCategory || "Imported",
    enabled: true,
    pollIntervalSec: tier === 1 ? 20 : 30,
    lastItemAt: null,
    medianLagSec: 20,
    itemCount: 0,
    errorCount: 0,
    lastError: null,
  };
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    action: "toggle" | "tier" | "add" | "bulk_import" | "delete";
    id?: string;
    tier?: SourceTier;
    rawList?: string;
    defaultTier?: SourceTier;
    defaultCategory?: string;
    source?: {
      name: string;
      type: SourceType;
      urlOrHandle: string;
      tier: SourceTier;
      category: string;
      pollIntervalSec?: number;
    };
  };

  if (body.action === "toggle" && body.id) {
    engineStore.update((s) => {
      const target = s.sources.find((x) => x.id === body.id);
      if (target) target.enabled = !target.enabled;
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "tier" && body.id && body.tier) {
    engineStore.update((s) => {
      const target = s.sources.find((x) => x.id === body.id);
      if (target) target.tier = body.tier!;
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "delete" && body.id) {
    engineStore.update((s) => {
      s.sources = s.sources.filter((x) => x.id !== body.id);
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "add" && body.source) {
    const newSource: Source = {
      id: `src-${crypto.randomUUID().slice(0, 8)}`,
      name: body.source.name.trim(),
      type: body.source.type,
      urlOrHandle: body.source.urlOrHandle.trim(),
      tier: body.source.tier,
      category: body.source.category || "DeFi & AI",
      enabled: true,
      pollIntervalSec: body.source.pollIntervalSec ?? 25,
      lastItemAt: null,
      medianLagSec: 20,
      itemCount: 0,
      errorCount: 0,
      lastError: null,
    };
    engineStore.update((s) => {
      s.sources.unshift(newSource);
    });
    return NextResponse.json({ ok: true, source: newSource });
  }

  if (body.action === "bulk_import" && body.rawList) {
    const lines = body.rawList.split(/\r?\n/);
    const defaultTier: SourceTier = body.defaultTier ?? 2;
    const defaultCategory = body.defaultCategory || "Boss Watchlist";
    let added = 0;
    let skipped = 0;

    engineStore.update((s) => {
      const existing = new Set(
        s.sources.map((x) => `${x.type}:${x.urlOrHandle.toLowerCase()}`)
      );

      for (const line of lines) {
        const parsed = parseBulkSourceLine(line, defaultTier, defaultCategory);
        if (!parsed) continue;
        const key = `${parsed.type}:${parsed.urlOrHandle.toLowerCase()}`;
        if (existing.has(key)) {
          skipped += 1;
          continue;
        }
        existing.add(key);
        s.sources.push({
          id: `src-${crypto.randomUUID().slice(0, 8)}`,
          ...parsed,
        });
        added += 1;
      }
    });

    return NextResponse.json({ ok: true, added, skipped });
  }

  return NextResponse.json({ error: "Invalid source action" }, { status: 400 });
}
