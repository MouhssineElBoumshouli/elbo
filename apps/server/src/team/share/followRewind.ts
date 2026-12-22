// team-layer: going back to an earlier message puts files back but leaves the branch where it is.
// After a share, or after taking in what others shared, the older files would then read as "this
// chat deletes everyone's newer work", and the next share would do exactly that. So the branch
// goes back to the version those files were made on.
import * as Effect from "effect/Effect";

import { SHARED_VERSION_REFS } from "./sharedBranch.ts";

type Execute<E> = (input: {
  readonly operation: string;
  readonly cwd: string;
  readonly args: ReadonlyArray<string>;
  readonly allowNonZeroExit?: boolean;
}) => Effect.Effect<{ readonly exitCode: number; readonly stdout: string }, E>;

/** `checkpoint` is the restored one; its first parent is the version checked out when it was made. */
export const followRewind = Effect.fn("TeamShare.followRewind")(function* <E>(
  execute: Execute<E>,
  input: { readonly cwd: string; readonly checkpoint: string },
) {
  const read = (args: ReadonlyArray<string>) =>
    execute({
      operation: "TeamShare.followRewind",
      cwd: input.cwd,
      args,
      allowNonZeroExit: true,
    }).pipe(Effect.map((result) => (result.exitCode === 0 ? result.stdout.trim() : "")));

  const shared = (yield* read(["for-each-ref", "--format=%(objectname)", SHARED_VERSION_REFS]))
    .split("\n")
    .filter((commit) => commit !== "");
  if (shared.length === 0) return;
  const madeOn = yield* read(["rev-parse", "--verify", "--quiet", `${input.checkpoint}^1`]);
  if (madeOn === "") return;
  let moved = false;
  for (const commit of shared) {
    const now = yield* read(["merge-base", commit, "HEAD"]);
    if (now !== (yield* read(["merge-base", commit, madeOn]))) moved = true;
  }
  const merging = (yield* read(["rev-parse", "--verify", "--quiet", "MERGE_HEAD"])) !== "";
  // A waiting merge would claim the older files are the combined result.
  if (!moved && !merging) return;
  // A combined version is committed only once the person confirms it, so a checkpoint of it was
  // made on an older version. A later one with exactly these files is the better match.
  const files = yield* read(["rev-parse", `${input.checkpoint}^{tree}`]);
  const later = (yield* read(["log", "--format=%H %T", `${madeOn}..HEAD`])).split("\n");
  const target = later.find((line) => line.endsWith(` ${files}`))?.split(" ")[0] ?? madeOn;
  yield* execute({
    operation: "TeamShare.followRewind",
    cwd: input.cwd,
    args: ["reset", "--quiet", "--mixed", moved ? target : "HEAD"],
  });
});
