// team-layer: undoing files needs Git's index at the end. A lock on it is looked for before any
// file is touched, so an undo never stops halfway.
import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import type * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import type * as Path from "effect/Path";
import { VcsProcessExitError } from "@t3tools/contracts/vcs";

import { isAbandonedIndexLock } from "../../vcs/indexLock.ts";
import type * as VcsDriver from "../../vcs/VcsDriver.ts";
import { GIT_INDEX_LOCKED_DETAIL } from "../../vcs/VcsProcess.ts";

type Execute = VcsDriver.VcsDriver["Service"]["execute"];

/**
 * `execute` for the commands of one undo. A Git that was killed leaves its lock forever: then they
 * use a copy of the index and the lock stays. A recent lock is another Git at work: refused.
 */
export const withFreeIndex = Effect.fn("TeamUndo.withFreeIndex")(function* (
  execute: Execute,
  files: { readonly fileSystem: FileSystem.FileSystem; readonly path: Path.Path },
  input: { readonly operation: string; readonly cwd: string },
) {
  const { fileSystem, path } = files;
  const location = yield* execute({ ...input, args: ["rev-parse", "--git-path", "index"] });
  const index = path.resolve(input.cwd, location.stdout.replace(/\r?\n$/, ""));
  const lock = yield* fileSystem.stat(`${index}.lock`).pipe(Effect.option);
  if (Option.isNone(lock)) return execute;
  const refused = new VcsProcessExitError({
    ...input,
    command: "git",
    exitCode: 128,
    detail: GIT_INDEX_LOCKED_DETAIL,
  });
  const madeAt = Option.getOrUndefined(lock.value.mtime)?.getTime();
  if (!isAbandonedIndexLock(madeAt, yield* Clock.currentTimeMillis)) return yield* refused;

  const copy = yield* Effect.gen(function* () {
    const directory = yield* fileSystem.makeTempDirectoryScoped({ prefix: "t3-undo-index-" });
    const target = path.join(directory, "index");
    // A repository without a first save has no index yet; Git then starts an empty one.
    if (yield* fileSystem.exists(index)) yield* fileSystem.copyFile(index, target);
    return target;
  }).pipe(Effect.mapError(() => refused));
  const withCopy: Execute = (command) =>
    execute({ ...command, env: { ...command.env, GIT_INDEX_FILE: copy } });
  return withCopy;
});
