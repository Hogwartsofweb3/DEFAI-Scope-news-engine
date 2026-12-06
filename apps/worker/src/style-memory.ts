import crypto from "node:crypto";
import type { FeedbackEvent, StyleRule } from "@defai/shared";

/**
 * Closed-Loop Style Memory:
 * Unlike Coinvo ("Nothing here becomes a rule by itself"), this analyzer inspects
 * editor edits and feedback notes and automatically promotes or increments
 * structured `style_rules` injected into every subsequent drafting prompt.
 */
export function evaluateFeedbackForStyleMemory(
  event: FeedbackEvent,
  existingRules: StyleRule[]
): { updatedRules: StyleRule[]; promotedRule: StyleRule | null } {
  const rules = existingRules.map((r) => ({ ...r }));
  let promotedRule: StyleRule | null = null;

  const noteLower = event.note.toLowerCase();

  // 1. Explicit promotion requested by editor with a custom note
  if (event.promoteToRule && event.note.trim().length >= 8) {
    const existing = rules.find(
      (r) => r.instruction.toLowerCase() === event.note.trim().toLowerCase()
    );
    if (existing) {
      existing.sourceFeedbackCount += 1;
      existing.active = true;
      promotedRule = existing;
    } else {
      const ruleType: StyleRule["ruleType"] = noteLower.includes("opener")
        ? "opener"
        : noteLower.includes("flag") || noteLower.includes("logo") || noteLower.includes("image")
          ? "graphic_layout"
          : noteLower.includes("never") || noteLower.includes("avoid") || noteLower.includes("dash")
            ? "banned_phrase"
            : "tone";

      const newRule: StyleRule = {
        id: `rule-${crypto.randomUUID().slice(0, 8)}`,
        brandId: "defai-scope",
        ruleType,
        instruction: event.note.trim(),
        active: true,
        sourceFeedbackCount: 1,
        priority: 88,
        createdAt: new Date().toISOString(),
      };
      rules.unshift(newRule);
      promotedRule = newRule;
    }
    return { updatedRules: rules, promotedRule };
  }

  // 2. Automatic diff detection when editor approved with edits
  if (event.action === "approved_edited") {
    const orig = event.originalText.trim();
    const fin = event.finalText.trim();

    // Did the editor add a missing opener?
    const hasOpener = (s: string) => /^(JUST IN|BREAKING|NEW|ALERT):/i.test(s);
    if (!hasOpener(orig) && hasOpener(fin)) {
      const openerRule = rules.find((r) => r.id === "rule-opener-required");
      if (openerRule) {
        openerRule.sourceFeedbackCount += 1;
        openerRule.priority = Math.min(100, openerRule.priority + 1);
        promotedRule = openerRule;
      }
    }

    // Did the editor remove em-dashes?
    if ((orig.includes("—") || orig.includes("–")) && !fin.includes("—") && !fin.includes("–")) {
      const dashRule = rules.find((r) => r.id === "rule-no-em-dash");
      if (dashRule) {
        dashRule.sourceFeedbackCount += 1;
        promotedRule = dashRule;
      }
    }

    // Did the editor significantly shorten a wordy headline?
    if (orig.length > 0 && fin.length < orig.length * 0.75) {
      const briefRule = rules.find((r) => r.id === "rule-brief-layman");
      if (briefRule) {
        briefRule.sourceFeedbackCount += 1;
        promotedRule = briefRule;
      }
    }
  }

  return { updatedRules: rules, promotedRule };
}

export function buildStyleRulesPromptBlock(rules: StyleRule[]): string {
  const active = rules
    .filter((r) => r.active)
    .sort((a, b) => b.priority - a.priority);

  if (active.length === 0) return "";
  return active
    .map((r, i) => `${i + 1}. [${r.ruleType.toUpperCase()}] ${r.instruction}`)
    .join("\n");
}
