// @effect-diagnostics effectFnOpportunity:off - one small step inside a traced one.
// team-layer: "Cancel" while the AI fits two versions together: stops it, then waits until it is
// out of the files, so putting them back is not overwritten again.
import { CommandId, type ThreadId } from "@t3tools/contracts";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Schedule from "effect/Schedule";

import type * as Orchestrator from "../../orchestration-v2/Orchestrator.ts";
import type * as ThreadManagementService from "../../orchestration-v2/ThreadManagementService.ts";

const CHECK_EVERY = "250 millis";
const GIVE_UP_AFTER = "20 seconds";

/** How the id of the message that asks for a fitting begins; `stopFitting` finds it by that. */
export const fitMessageStart = (threadId: ThreadId) => `team-share:${threadId}:`;

/** Ends quietly also when the AI did not stop in time: the caller looks at the chat again. */
export const stopFitting = (
  services: {
    readonly orchestrator: Orchestrator.OrchestratorV2["Service"];
    readonly threads: ThreadManagementService.ThreadManagementService["Service"];
  },
  threadId: ThreadId,
) =>
  Effect.gen(function* () {
    const { orchestrator, threads } = services;
    const key = `server:team-share-stop:${threadId}:${DateTime.toEpochMillis(yield* DateTime.now)}`;
    // Still waiting its turn: it would start on files that no longer hold the fitting.
    const { runs } = yield* orchestrator.getThreadRecords(threadId, ["runs"]);
    for (const run of runs) {
      if (run.status !== "queued" || !run.userMessageId.startsWith(fitMessageStart(threadId))) {
        continue;
      }
      yield* threads.dispatch({
        type: "queued-run.cancel",
        commandId: CommandId.make(`${key}:${run.id}`),
        threadId,
        runId: run.id,
      });
    }
    // Stops the helpers it started too; they work in the same files.
    yield* threads.dispatch({
      type: "thread.stop",
      commandId: CommandId.make(key),
      threadId,
      reason: "Fitting two versions together was cancelled.",
    });
    yield* orchestrator.getThreadShell(threadId).pipe(
      Effect.repeat({
        until: (shell) => (shell?.activeRunId ?? null) === null,
        schedule: Schedule.spaced(CHECK_EVERY),
      }),
      Effect.timeoutOption(GIVE_UP_AFTER),
    );
  });
