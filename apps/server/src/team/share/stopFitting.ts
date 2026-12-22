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

/** Ends quietly also when the AI did not stop in time: the caller looks at the chat again. */
export const stopFitting = (
  services: {
    readonly orchestrator: Orchestrator.OrchestratorV2["Service"];
    readonly threads: ThreadManagementService.ThreadManagementService["Service"];
  },
  threadId: ThreadId,
) =>
  Effect.gen(function* () {
    const activeRun = services.orchestrator
      .getThreadShell(threadId)
      .pipe(Effect.map((shell) => shell?.activeRunId ?? null));
    const runId = yield* activeRun;
    if (runId === null) return;
    yield* services.threads.dispatch({
      type: "run.interrupt",
      commandId: CommandId.make(
        `server:team-share-stop:${runId}:${DateTime.toEpochMillis(yield* DateTime.now)}`,
      ),
      threadId,
      runId,
      reason: "Fitting two versions together was cancelled.",
      holdQueue: true,
    });
    yield* activeRun.pipe(
      Effect.repeat({ until: (active) => active === null, schedule: Schedule.spaced(CHECK_EVERY) }),
      Effect.timeoutOption(GIVE_UP_AFTER),
    );
  });
