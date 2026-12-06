import { runPipelineCycle } from "./pipeline.js";

const isOnce = process.argv.includes("--once");
const intervalMs = Number(process.env.WORKER_POLL_INTERVAL_MS ?? 20_000);

async function main() {
  console.log(
    `[DEFAI Scope Worker] Starting (${isOnce ? "single-pass" : `interval ${intervalMs}ms`})`
  );

  const runOnce = async () => {
    try {
      const summary = await runPipelineCycle();
      console.log(
        `[Cycle] ingested=${summary.ingested} dropped_noise=${summary.droppedNoise} merged_dupes=${summary.mergedDuplicates} stories=${summary.newStories} drafts=${summary.newDrafts} llm_cost=$${summary.llmCostUsd.toFixed(4)} (${summary.durationMs}ms)`
      );
    } catch (err) {
      console.error("[Cycle Error]", err);
    }
  };

  await runOnce();
  if (!isOnce) {
    setInterval(runOnce, intervalMs);
  }
}

main();
