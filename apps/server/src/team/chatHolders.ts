/**
 * Leaves out claims that hold nothing against a chat:
 *
 * - those of its own family (`chatFamily`): its main chat and their helpers,
 * - those of the person's chats that stopped in the same folder (`chatClaimStillHolds`): they
 *   made later chats stop on a "held by another of your chats" card for files nobody was touching,
 * - those of the person's chats in a copy of their own with nothing left that is not shared,
 * - those of the same person on another computer: they are here now, and nobody there can answer,
 * - all of them while this chat fits its work together with what others shared (`isFitting`).
 *
 * @module chatHolders
 */
import type { TeamClaim, TeamThreadRef } from "@t3tools/contracts/team";
import * as Effect from "effect/Effect";

import type { TeamContext } from "../mcp/toolkits/team/resolve.ts";
import * as Orchestrator from "../orchestration-v2/Orchestrator.ts";
import * as GitVcsDriver from "../vcs/GitVcsDriver.ts";
import { makeChatFamily } from "./chatFamily.ts";
import { chatClaimStillHolds, sameThread } from "./heldElsewhere.ts";
import { isFitting } from "./share/fitRun.ts";
import { hasUnshared } from "./share/hasUnshared.ts";

type Holder = Pick<TeamClaim, "memberId" | "thread">;

export const makeChatHolders = Effect.gen(function* () {
  const orchestrator = yield* Orchestrator.OrchestratorV2;
  const git = yield* GitVcsDriver.GitVcsDriver;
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
    holderOf: (claim: C) => Holder,
  ): Effect.Effect<ReadonlyArray<C>> =>
    Effect.gen(function* () {
      const others = yield* outsideFamily(context, claims, (claim) => holderOf(claim).thread);
      const viewer = yield* shellOf(context.thread);
      const fitting = viewer !== null && (yield* isFitting(orchestrator, viewer));
      return yield* Effect.filter(others, (claim) =>
        Effect.gen(function* () {
          const { thread, memberId } = holderOf(claim);
          if (sameThread(thread, context.thread)) return true;
          if (fitting) return false;
          if (thread.environmentId !== context.thread.environmentId) {
            return memberId !== context.member.memberId;
          }
          const shell = yield* shellOf(thread);
          if (shell === null) return true;
          const running = shell.activeRunId !== null;
          const inViewersCopy =
            viewer !== null &&
            viewer.worktreePath === null &&
            shell.projectId === viewer.projectId &&
            shell.worktreePath === null;
          if (!chatClaimStillHolds({ inViewersCopy, running })) return false;
          return (
            running || shell.worktreePath === null || (yield* hasUnshared(git, shell.worktreePath))
          );
        }),
      );
    });

  return { outsideFamily, stillHolding };
});
