import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { engineStore } from "@defai/db";
import type { Source, SourceTier, SourceType } from "@defai/shared";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    action: "toggle" | "tier" | "add";
    id?: string;
    tier?: SourceTier;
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

  return NextResponse.json({ error: "Invalid source action" }, { status: 400 });
}
