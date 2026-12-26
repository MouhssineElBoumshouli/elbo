// team-layer: a chat's copy takes in what others shared before its AI starts on a request.
// `RunExecutionService` calls `takeLatestBeforeTurn` ahead of the turn's first checkpoint, so the
// new files count as others' work, not as this turn's. `TeamShare` installs what it does.
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import * as Effect from "effect/Effect";

type TakeLatest = (threadId: ThreadId) => Effect.Effect<void>;

let installed: TakeLatest | undefined;

/** Returns a function that removes it again. */
export function installTakeLatest(take: TakeLatest): () => void {
  installed = take;
  return () => {
    if (installed === take) installed = undefined;
  };
}

/** Never fails, and never holds a request up for long. */
export const takeLatestBeforeTurn = (threadId: ThreadId): Effect.Effect<void> =>
  Effect.suspend(() => installed?.(threadId) ?? Effect.void);
