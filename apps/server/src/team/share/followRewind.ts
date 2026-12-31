// team-layer: going back to an earlier message puts files back but leaves the branch where it is.
// After a share, or after taking in what others shared, the older files would then read as "this
// chat deletes everyone's newer work", and the next share would do exactly that. So the branch
// goes back to the version those files were made on, unless they have all that others changed since.
import * as Effect from "effect/Effect";

import { SHARED_VERSION_REFS } from "./sharedBranch.ts";

type Execute<E> = (input: {
  readonly operation: string;
  readonly cwd: string;
  readonly args: ReadonlyArray<string>;
  readonly allowNonZeroExit?: boolean;
  readonly outputMode?: "error";
}) => Effect.Effect<{ readonly exitCode: number; readonly stdout: string }, E>;

const reader =
  <E>(execute: Execute<E>, cwd: string) =>
  (args: ReadonlyArray<string>) =>
    execute({
      operation: "TeamShare.followRewind",
      cwd,
      args,
      allowNonZeroExit: true,
    }).pipe(Effect.map((result) => (result.exitCode === 0 ? result.stdout.trim() : "")));

/**
 * The version a checkpoint's files were made on, and the shared ones it is compared with. Null in
 * a project nobody shares. The first parent is the version checked out when it was made.
 */
export const madeOnVersion = Effect.fn("TeamShare.madeOnVersion")(function* <E>(
  execute: Execute<E>,
  input: { readonly cwd: string; readonly checkpoint: string },
) {
  const read = reader(execute, input.cwd);
  const shared = (yield* read(["for-each-ref", "--format=%(objectname)", SHARED_VERSION_REFS]))
    .split("\n")
    .filter((commit) => commit !== "");
  if (shared.length === 0) return null;
  const madeOn = yield* read(["rev-parse", "--verify", "--quiet", `${input.checkpoint}^1`]);
  if (madeOn === "") return null;
  // Files saved as a version right after the checkpoint, as a share does, are better compared with
  // that one. Not with a merge or a later version: those can have the same files because a message
  // took out what others had shared.
  const files = yield* read(["rev-parse", `${input.checkpoint}^{tree}`]);
  const later = (yield* read(["log", "--format=%H %T %P", `${madeOn}..HEAD`])).split("\n");
  const next = later.find((line) => line.endsWith(` ${files} ${madeOn}`));
  const version = next?.split(" ")[0] ?? madeOn;
  return { shared, version };
});

const DIFF_TREE = [
  "-c",
  "diff.relative=false",
  "diff-tree",
  "-r",
  "-z",
  "--name-only",
  "--no-renames",
  "--ignore-submodules=none",
];

/** `checkpoint` is the restored one. */
export const followRewind = Effect.fn("TeamShare.followRewind")(function* <E>(
  execute: Execute<E>,
  input: { readonly cwd: string; readonly checkpoint: string },
) {
  const madeOn = yield* madeOnVersion(execute, input);
  if (madeOn === null) return;
  const { shared, version } = madeOn;
  const read = reader(execute, input.cwd);
  const changedBetween = (from: string, to: string) =>
    execute({
      operation: "TeamShare.followRewind",
      cwd: input.cwd,
      args: [...DIFF_TREE, from, to],
      // A list cut short would hide a file.
      outputMode: "error",
    }).pipe(Effect.map(({ stdout }) => stdout.split("\0").filter((file) => file !== "")));
  /**
   * Whether the files have all that others changed or deleted between two shared versions, as they
   * left it. The next share is then the same from either, and staying on the newer one is simpler.
   */
  const upToDate = (then: string, now: string) =>
    Effect.zipWith(
      changedBetween(then, now),
      changedBetween(now, input.checkpoint),
      (byOthers, different) => {
        const theirs = new Set(byOthers);
        return !different.some((file) => theirs.has(file));
      },
    ).pipe(Effect.orElseSucceed(() => false));
  let moved = false;
  for (const commit of shared) {
    const now = yield* read(["merge-base", commit, "HEAD"]);
    const then = yield* read(["merge-base", commit, version]);
    if (now === then) continue;
    // Taking back a failed undo goes forward again, and always has to.
    const goesBack = (yield* read(["merge-base", now, then])) === then;
    if (!goesBack || !(yield* upToDate(then, now))) moved = true;
  }
  const merging = (yield* read(["rev-parse", "--verify", "--quiet", "MERGE_HEAD"])) !== "";
  // A waiting merge would claim the older files are the combined result.
  if (!moved && !merging) return;
  yield* execute({
    operation: "TeamShare.followRewind",
    cwd: input.cwd,
    args: ["reset", "--quiet", "--mixed", moved ? version : "HEAD"],
  });
});
