// team-layer: the pages the newest finished answer made or changed. Pure.
import type { ThreadCheckpointSummary } from "@t3tools/client-runtime/state/thread-checkpoints";

const SHOWN = 3;

export function madePages(
  summaries: ReadonlyArray<Pick<ThreadCheckpointSummary, "runId" | "files">>,
  runId: ThreadCheckpointSummary["runId"] | null,
): ReadonlyArray<string> {
  const files = summaries.findLast((summary) => summary.runId === runId)?.files ?? [];
  return files
    .filter((file) => file.kind !== "deleted" && /\.html?$/i.test(file.path))
    .slice(0, SHOWN)
    .map((file) => file.path);
}
