import { NextResponse } from "next/server";
import { computePerformanceSummary, engineStore } from "@defai/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const state = engineStore.read();
  return NextResponse.json({
    ...state,
    performance: computePerformanceSummary(state),
    stats: {
      waitingDrafts: state.drafts.filter((d) => d.status === "queued").length,
      urgentDrafts: state.drafts.filter((d) => d.status === "queued" && d.urgent).length,
      publishedDrafts: state.drafts.filter((d) => d.status === "published").length,
      droppedNoiseCount: state.rawItems.filter((r) => r.filterStatus === "dropped_noise").length,
      dedupedCount: state.rawItems.filter((r) => r.filterStatus === "duplicate").length,
      activeSources: state.sources.filter((s) => s.enabled).length,
      totalSources: state.sources.length,
      cachedCoins: state.coinCache.length,
      activeStyleRules: state.styleRules.filter((r) => r.active).length,
      outlierCount: state.outliers.length,
    },
  });
}
