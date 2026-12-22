// @effect-diagnostics effectFnOpportunity:off - one small step inside a traced one.
// team-layer: whether a combined version still has what others shared. The AI can put this chat's
// own files back over theirs; Git then sees a finished merge and would take their work out.
import * as Effect from "effect/Effect";

import type * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";
import { QUIET_GIT_ENV } from "../quietGit.ts";
import { ShareGitError } from "./shareGitError.ts";

interface LeftOut {
  /** What others did there is gone, or the whole file is: never right. */
  readonly lost: ReadonlyArray<string>;
  /** Changed by both, and only this chat's version is there: the person decides. */
  readonly replaced: ReadonlyArray<string>;
}

/** `changedSince` lists the files that differ from this chat's version before the fitting. */
function leftOut(input: {
  readonly changedByOthers: ReadonlyArray<string>;
  /** Where the shared version differs from this chat's: elsewhere both already had the same. */
  readonly sharedDiffers: ReadonlyArray<string>;
  readonly changedSince: ReadonlyArray<string>;
  /** Files of the shared version that the combined one no longer has, and this chat did not delete itself. */
  readonly deleted: ReadonlyArray<string>;
  readonly clashes: ReadonlyArray<string>;
}): LeftOut {
  const differs = new Set(input.sharedDiffers);
  const since = new Set(input.changedSince);
  const clashes = new Set(input.clashes);
  const missing = input.changedByOthers.filter((file) => differs.has(file) && !since.has(file));
  const deleted = new Set(input.deleted);
  return {
    // Without a clash Git had both changes in; only the AI can have taken theirs out again.
    lost: input.changedByOthers.filter(
      (file) => deleted.has(file) || (missing.includes(file) && !clashes.has(file)),
    ),
    replaced: missing.filter((file) => clashes.has(file) && !deleted.has(file)),
  };
}

/** `tree` is the combined version; without one, the files as they are now. */
export const fitLeavesOut = (
  git: GitVcsDriver.GitVcsDriver["Service"],
  input: {
    readonly folder: string;
    readonly base: string;
    readonly work: string;
    readonly clashes: ReadonlyArray<string>;
    readonly tree?: string;
  },
) => {
  const { folder, base, work } = input;
  const files = (args: ReadonlyArray<string>) =>
    git
      .execute({
        operation: "TeamShare.fitLeavesOut",
        cwd: folder,
        args: ["diff", "--name-only", "--no-renames", "-z", ...args],
        env: QUIET_GIT_ENV,
      })
      .pipe(
        Effect.map((result) => result.stdout.split("\0").filter((file) => file !== "")),
        Effect.mapError(
          () => new ShareGitError({ detail: "The combined version could not be compared." }),
        ),
      );
  const now = input.tree === undefined ? [] : [input.tree];
  const deletedNow = files(["--diff-filter=D", base, ...now]);
  const deletedByMe = files(["--diff-filter=D", `${base}...${work}`]);
  return Effect.all({
    deleted: Effect.zipWith(deletedNow, deletedByMe, (gone, mine) =>
      gone.filter((file) => !mine.includes(file)),
    ),
    changedByOthers: files([`${work}...${base}`]),
    sharedDiffers: files([work, base]),
    changedSince: files([work, ...now]),
  }).pipe(Effect.map((changes) => leftOut({ ...changes, clashes: input.clashes })));
};
