/**
 * Leaves out claims that hold nothing against a chat:
 *
 * - those of its own family (`chatFamily`): its main chat and their helpers,
 * - those of the person's chats that stopped in the same folder (`chatClaimStillHolds`): they
 *   made later chats stop on a "held by another of your chats" card for files nobody was touching.
 *
 * @module chatHolders
 */
import type { TeamThreadRef } from "@t3tools/contracts";
import * as Effect from "effect/Effect";

import type { TeamContext } from "../mcp/toolkits/team/resolve.ts";
import * as Orchestrator from "../orchestration-v2/Orchestrator.ts";
import { makeChatFamily } from "./chatFamily.ts";
import { chatClaimStillHolds, sameThread } from "./heldElsewhere.ts";

export const makeChatHolders = Effect.gen(function* () {
  const orchestrator = yield* Orchestrator.OrchestratorV2;
  const family = yield* makeChatFamily;
  const shellOf = (thread: TeamThreadRef) =>
    orchestrator.getThreadShell(thread.threadId).pipe(Effect.orElseSucceed(() => null));

  /** `claims` without those of this chat's helpers and main chat. */
  const outsideFamily = <C>(
    context: TeamContext,
    claims: ReadonlyArray<C>,
    threadOf: (claim: C) => TeamThreadRef,
  ): Effect.Effect<ReadonlyArray<C>> =>
    Effect.gen(function* () {
      const inFamily = yield* family.familyOf(context.thread.threadId);
      return yield* Effect.filter(claims, (claim) => {
        const thread = threadOf(claim);
        return sameThread(thread, context.thread) ||
          thread.environmentId !== context.thread.environmentId
          ? Effect.succeed(true)
          : inFamily(thread.threadId).pipe(Effect.map((ours) => !ours));
      });
    });

  /** The claims that hold files against this chat, and its own. */
  const stillHolding = <C>(
    context: TeamContext,
    claims: ReadonlyArray<C>,
    threadOf: (claim: C) => TeamThreadRef,
  ): Effect.Effect<ReadonlyArray<C>> =>
    Effect.gen(function* () {
      const others = yield* outsideFamily(context, claims, threadOf);
      const viewer = yield* shellOf(context.thread);
      if (viewer === null || viewer.worktreePath !== null) return others;
      return yield* Effect.filter(others, (claim) => {
        const thread = threadOf(claim);
        // Another server's chat is a teammate's, or this person's on another computer.
        if (
          sameThread(thread, context.thread) ||
          thread.environmentId !== context.thread.environmentId
        ) {
          return Effect.succeed(true);
        }
        return shellOf(thread).pipe(
          Effect.map((shell) =>
            chatClaimStillHolds({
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

  return { outsideFamily, stillHolding };
});
