// oxlint-disable effecttsgo/effect-fn-opportunity -- one small read inside traced steps.
// team-layer: the turn in which a chat's AI fits its work together with what others shared.
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import * as Effect from "effect/Effect";

import type * as Orchestrator from "../../orchestration-v2/Orchestrator.ts";

/** How the id of the message that asks for a fitting begins. */
export const fitMessageStart = (threadId: ThreadId) => `team-share:${threadId}:`;

/**
 * Whether the chat's current turn, or else its last one, is a fitting. It works on files that
 * others hold by design, in the chat's own copy: a "someone is editing this" card would stop the
 * very step that brings the two together.
 */
export const isFitting = (
  orchestrator: Orchestrator.OrchestratorV2["Service"],
  shell: {
    readonly id: ThreadId;
    readonly activeRunId: string | null;
    readonly latestRunId: string | null;
  },
) =>
  Effect.gen(function* () {
    const runId = shell.activeRunId ?? shell.latestRunId;
    if (runId === null) return false;
    const { runs } = yield* orchestrator.getThreadRecords(shell.id, ["runs"]);
    const run = runs.find((candidate) => candidate.id === runId);
    return run?.userMessageId.startsWith(fitMessageStart(shell.id)) ?? false;
  }).pipe(Effect.orElseSucceed(() => false));
