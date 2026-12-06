import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { engineStore } from "@defai/db";
import type { DispatchMode, FeedbackEvent } from "@defai/shared";
import { dispatchDraftToX } from "@defai/worker/dispatch";
import { evaluateFeedbackForStyleMemory } from "@defai/worker/style-memory";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = (await request.json()) as {
    action: "approve_immediate" | "approve_jitter" | "reject" | "save_edit";
    editedCopy?: string;
    note?: string;
    rejectionReason?: string;
    promoteToRule?: boolean;
    editorName?: string;
  };

  const state = engineStore.read();
  const draft = state.drafts.find((d) => d.id === id);
  if (!draft) {
    return NextResponse.json({ error: "Draft not found" }, { status: 404 });
  }

  const editorName = body.editorName || "Mhykhael";
  const finalCopy = (body.editedCopy ?? draft.editedCopy ?? draft.originalCopy).trim();
  const wasEdited = finalCopy !== draft.originalCopy.trim();

  if (body.action === "save_edit") {
    engineStore.update((s) => {
      const target = s.drafts.find((d) => d.id === id);
      if (target) target.editedCopy = finalCopy;
    });
    return NextResponse.json({ ok: true, draftId: id });
  }

  if (body.action === "reject") {
    const fb: FeedbackEvent = {
      id: `fb-${crypto.randomUUID().slice(0, 8)}`,
      draftId: id,
      editorName,
      action: "rejected",
      originalText: draft.originalCopy,
      finalText: finalCopy,
      note: body.note || body.rejectionReason || "Rejected by editor",
      promoteToRule: Boolean(body.promoteToRule),
      createdAt: new Date().toISOString(),
    };

    const { updatedRules, promotedRule } = evaluateFeedbackForStyleMemory(
      fb,
      state.styleRules
    );

    engineStore.update((s) => {
      const target = s.drafts.find((d) => d.id === id);
      if (target) {
        target.status = "rejected";
        target.rejectionReason = body.rejectionReason || body.note || "Rejected";
      }
      s.feedbackEvents.unshift(fb);
      s.styleRules = updatedRules;
    });

    return NextResponse.json({ ok: true, status: "rejected", promotedRule });
  }

  // Approve & Dispatch (immediate or jitter)
  const mode: DispatchMode =
    body.action === "approve_immediate" ? "immediate" : "jitter";
  const publishedDrafts = state.drafts.filter((d) => d.status === "published");
  const candidateDraft = { ...draft, editedCopy: wasEdited ? finalCopy : draft.editedCopy };

  const dispatchResult = await dispatchDraftToX(
    candidateDraft,
    publishedDrafts,
    state.safetySettings,
    mode
  );

  if (!dispatchResult.ok) {
    return NextResponse.json(
      { ok: false, error: dispatchResult.error },
      { status: 409 }
    );
  }

  const fb: FeedbackEvent = {
    id: `fb-${crypto.randomUUID().slice(0, 8)}`,
    draftId: id,
    editorName,
    action: wasEdited ? "approved_edited" : "approved_as_written",
    originalText: draft.originalCopy,
    finalText: finalCopy,
    note: body.note || "",
    promoteToRule: Boolean(body.promoteToRule),
    createdAt: new Date().toISOString(),
  };

  const { updatedRules, promotedRule } = evaluateFeedbackForStyleMemory(
    fb,
    state.styleRules
  );

  const now = new Date().toISOString();
  engineStore.update((s) => {
    const target = s.drafts.find((d) => d.id === id);
    if (target) {
      target.editedCopy = wasEdited ? finalCopy : target.editedCopy;
      target.status = "published";
      target.dispatchMode = mode;
      target.xPostId = dispatchResult.xPostId;
      target.approvedAt = now;
      target.publishedAt = now;
    }
    s.safetySettings.postsToday += 1;
    s.feedbackEvents.unshift(fb);
    s.styleRules = updatedRules;
  });

  return NextResponse.json({
    ok: true,
    dryRun: dispatchResult.dryRun,
    xPostId: dispatchResult.xPostId,
    jitterDelaySec: dispatchResult.jitterDelaySec,
    promotedRule,
  });
}
