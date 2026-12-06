import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { engineStore } from "@defai/db";
import type { SafetySettings, StyleRuleType } from "@defai/shared";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    action: "update_safety" | "toggle_rule" | "add_rule" | "delete_rule";
    safety?: Partial<SafetySettings>;
    ruleId?: string;
    rule?: { ruleType: StyleRuleType; instruction: string; priority?: number };
  };

  if (body.action === "update_safety" && body.safety) {
    engineStore.update((s) => {
      s.safetySettings = {
        ...s.safetySettings,
        ...body.safety,
        updatedAt: new Date().toISOString(),
      };
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "toggle_rule" && body.ruleId) {
    engineStore.update((s) => {
      const r = s.styleRules.find((x) => x.id === body.ruleId);
      if (r) r.active = !r.active;
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "add_rule" && body.rule) {
    engineStore.update((s) => {
      s.styleRules.unshift({
        id: `rule-${crypto.randomUUID().slice(0, 8)}`,
        brandId: "defai-scope",
        ruleType: body.rule!.ruleType,
        instruction: body.rule!.instruction.trim(),
        active: true,
        sourceFeedbackCount: 1,
        priority: body.rule!.priority ?? 85,
        createdAt: new Date().toISOString(),
      });
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "delete_rule" && body.ruleId) {
    engineStore.update((s) => {
      s.styleRules = s.styleRules.filter((x) => x.id !== body.ruleId);
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Invalid settings action" }, { status: 400 });
}
