// team-layer: puts a chat's own folders back, but leaves what an earlier undo was told to keep.
import type {
  CheckpointId,
  CheckpointRef,
  CheckpointScopeId,
} from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2CheckpointScope } from "@t3tools/contracts/orchestrationV2";
import * as Effect from "effect/Effect";

import type * as CheckpointStore from "../../checkpointing/CheckpointStore.ts";
import type { CheckpointServiceV2 } from "../../orchestration-v2/CheckpointService.ts";
import type { RefStretch } from "./keepFiles.ts";
import { keptStretches } from "./keptEarlier.ts";

type Restore = CheckpointServiceV2["Service"]["restore"];
type RestoreInput = Parameters<Restore>[0];
type Target = RestoreInput["targets"][number] & {
  readonly scope: Pick<OrchestrationV2CheckpointScope, "id" | "cwd" | "label">;
  /** The messages undone now that changed this folder. */
  readonly undone: ReadonlyArray<number>;
};

export interface RestoreKeepingInput {
  /** The point the person goes back to. */
  readonly checkpointId: CheckpointId;
  readonly targets: ReadonlyArray<Target>;
  readonly scopes: RestoreInput["scopes"];
  /** The messages undone before. */
  readonly undoneEarlier: ReadonlyArray<number>;
}

/** Answers with the files that stay although a message undone now changed them too. */
export const restoreKeeping = Effect.fn("TeamUndo.restoreKeeping")(function* <E>(
  services: {
    readonly store: CheckpointStore.CheckpointStore["Service"];
    readonly restore: Restore;
    readonly nestedScopePaths: CheckpointServiceV2["Service"]["nestedScopePaths"];
    readonly withWorkspaceLock: <A, E1, R>(
      cwd: string,
      effect: Effect.Effect<A, E1, R>,
    ) => Effect.Effect<A, E1, R>;
    readonly refFor: (scopeId: CheckpointScopeId, name: string) => Effect.Effect<CheckpointRef>;
    /** Where a message's end was saved, and the folder when it was sent, best first. */
    readonly endOf: (scopeId: CheckpointScopeId, message: number) => Effect.Effect<CheckpointRef>;
    readonly sentOf: (
      scopeId: CheckpointScopeId,
      message: number,
    ) => Effect.Effect<ReadonlyArray<CheckpointRef>>;
    readonly fail: (scopeId: CheckpointScopeId, cause: unknown) => Effect.Effect<never, E>;
  },
  input: RestoreKeepingInput,
) {
  const { store, refFor, endOf, sentOf } = services;
  const { undoneEarlier, scopes } = input;
  if (undoneEarlier.length === 0) {
    yield* services.restore(input);
    return [];
  }
  const nested = yield* services.nestedScopePaths(scopes);

  const withKept = Effect.fnUntraced(function* (target: Target) {
    const { scope, checkpoint, undone } = target;
    const { cwd } = scope;
    const excludePaths = nested.get(scope.id);
    const capturedNow = yield* refFor(scope.id, "kept-now");
    const into = yield* refFor(scope.id, "with-kept");
    yield* Effect.addFinalizer(() =>
      store.deleteCheckpointRefs({ cwd, checkpointRefs: [capturedNow, into] }).pipe(Effect.ignore),
    );
    // What an undo that failed halfway left: the only copy of how the folder was before it.
    const beforeFailedUndo = yield* refFor(scope.id, "pre-rewind");
    const failedBefore = yield* store.hasCheckpointRef({ cwd, checkpointRef: beforeFailedUndo });
    if (!failedBefore) {
      yield* store.captureCheckpoint({
        cwd,
        checkpointRef: capturedNow,
        ...(excludePaths === undefined ? {} : { excludePaths }),
      });
    }
    const now = failedBefore ? beforeFailedUndo : capturedNow;
    const base = checkpoint.ordinalWithinScope;
    const kept = yield* Effect.forEach(
      keptStretches(base, undone, undoneEarlier),
      Effect.fnUntraced(function* ({ ended, sent }): Effect.fn.Return<RefStretch> {
        return {
          from: [ended === base ? checkpoint.ref : yield* endOf(scope.id, ended)],
          to: sent === null ? [now] : yield* sentOf(scope.id, sent),
        };
      }),
    );
    const byUndone = yield* Effect.forEach(
      undone,
      Effect.fnUntraced(function* (message): Effect.fn.Return<RefStretch> {
        return {
          from: yield* sentOf(scope.id, message),
          to: [yield* endOf(scope.id, message)],
        };
      }),
    );
    const mixed = yield* store.keepFiles({
      cwd,
      target: checkpoint.ref,
      now,
      into,
      kept,
      undone: byUndone,
    });
    return { target: { scope, checkpoint: { ...checkpoint, ref: into } }, mixed };
  });

  const prepared = yield* Effect.forEach(input.targets, (target) =>
    services
      .withWorkspaceLock(target.scope.cwd, withKept(target))
      .pipe(Effect.catch((cause) => services.fail(target.scope.id, cause))),
  );
  yield* services.restore({ targets: prepared.map(({ target }) => target), scopes });
  // By place: a submodule can be a target of its own and part of its project's folder.
  const left = new Map(
    prepared.flatMap(({ target: { scope }, mixed }) =>
      mixed.map((file) => [
        `${scope.cwd}/${file}`.replaceAll("\\", "/"),
        scope.label === undefined ? file : `${scope.label}/${file}`,
      ]),
    ),
  );
  return [...left.values()];
}, Effect.scoped);
