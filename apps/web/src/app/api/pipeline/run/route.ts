import { NextResponse } from "next/server";
import { runPipelineCycle } from "@defai/worker/pipeline";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const summary = await runPipelineCycle();
    return NextResponse.json({ ok: true, summary });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
