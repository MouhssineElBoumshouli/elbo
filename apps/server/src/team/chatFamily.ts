/**
 * A chat and its helpers (subagents with their own chat, and a workflow's agent steps) as one
 * family. They work on one task for one person, and the main chat waits for its helpers: treating
 * them as rivals for a file made a helper wait for the very chat that was waiting for it. A fork
 * or a side chat is its own chat: the person drives it.
 *
 * @module chatFamily
 */
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2AppThreadLineage } from "@t3tools/contracts/orchestrationV2";
import * as Effect from "effect/Effect";

import * as Orchestrator from "../orchestration-v2/Orchestrator.ts";

/** The chat a helper works for; null for a chat a person drives. */
const parentOfHelper = (lineage: OrchestrationV2AppThreadLineage): ThreadId | null =>
  lineage.relationshipToParent === "subagent" || lineage.workflowStep === true
    ? lineage.parentThreadId
    : null;

export const makeChatFamily = Effect.gen(function* () {
  const orchestrator = yield* Orchestrator.OrchestratorV2;

  const parentOf = (threadId: ThreadId) =>
    orchestrator.getThreadShell(threadId).pipe(
      Effect.map((shell) => (shell === null ? null : parentOfHelper(shell.lineage))),
      Effect.orElseSucceed(() => null),
    );

  const isHelper = (threadId: ThreadId) =>
    parentOf(threadId).pipe(Effect.map((parent) => parent !== null));

  /** The chat at the top: a helper can start helpers of its own. */
  const mainChatOf = Effect.fn("chatFamily.mainChatOf")(function* (threadId: ThreadId) {
    const seen = new Set<ThreadId>();
    let current = threadId;
    while (!seen.has(current)) {
      seen.add(current);
      const parent = yield* parentOf(current);
      if (parent === null) break;
      current = parent;
    }
    return current;
  });

  /** Whether a chat of this server is `threadId` itself or in its family. */
  const familyOf = (threadId: ThreadId) =>
    mainChatOf(threadId).pipe(
      Effect.map(
        (main) => (other: ThreadId) =>
          other === threadId
            ? Effect.succeed(true)
            : mainChatOf(other).pipe(Effect.map((otherMain) => otherMain === main)),
      ),
    );

  return { isHelper, familyOf };
});
