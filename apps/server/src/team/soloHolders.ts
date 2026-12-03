/**
 * Leaves out claims that no longer hold anything for a solo chat working in the project folder
 * itself (see `soloClaimStillHolds`): a finished chat in the same folder made later chats stop on
 * a "held by another of your chats" card for files it was no longer touching.
 *
 * @module soloHolders
 */
import type { TeamThreadRef } from "@t3tools/contracts";
import * as Effect from "effect/Effect";

import type { TeamContext } from "../mcp/toolkits/team/resolve.ts";
import * as Orchestrator from "../orchestration-v2/Orchestrator.ts";
import { sameThread, soloClaimStillHolds } from "./heldElsewhere.ts";

export const makeSoloHolders = Effect.gen(function* () {
  const orchestrator = yield* Orchestrator.OrchestratorV2;
  const shellOf = (thread: TeamThreadRef) =>
    orchestrator.getThreadShell(thread.threadId).pipe(Effect.orElseSucceed(() => null));

  /** `claims` without those of chats that stopped in the same folder as this solo chat. */
  const stillHolding = <C>(
    context: TeamContext,
    claims: ReadonlyArray<C>,
    threadOf: (claim: C) => TeamThreadRef,
  ): Effect.Effect<ReadonlyArray<C>> =>
    Effect.gen(function* () {
      if (!context.solo) return claims;
      const viewer = yield* shellOf(context.thread);
      if (viewer === null || viewer.worktreePath !== null) return claims;
      return yield* Effect.filter(claims, (claim) => {
        const thread = threadOf(claim);
        if (sameThread(thread, context.thread)) return Effect.succeed(true);
        if (thread.environmentId !== context.thread.environmentId) return Effect.succeed(true);
        return shellOf(thread).pipe(
          Effect.map((shell) =>
            soloClaimStillHolds({
              inViewersCopy:
                shell !== null &&
                shell.projectId === viewer.projectId &&
                shell.worktreePath === null,
              running: shell !== null && shell.activeRunId !== null,
            }),
          ),
        );
      });
    });

  return { stillHolding };
});
