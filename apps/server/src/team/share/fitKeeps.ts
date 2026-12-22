// @effect-diagnostics effectFnOpportunity:off - one small step inside a traced one.
// team-layer: whether a combined version still has what others shared. The AI can put this chat's
// own files back over theirs; Git then sees a finished merge and would take their work out.
import * as Effect from "effect/Effect";

import type * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";
import { QUIET_GIT_ENV } from "../quietGit.ts";
import { ShareGitError } from "./shareGit.ts";

interface LeftOut {
  /** Changed only by others, and gone from the combined version: never right. */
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
  readonly clashes: ReadonlyArray<string>;
}): LeftOut {
  const differs = new Set(input.sharedDiffers);
  const since = new Set(input.changedSince);
  const clashes = new Set(input.clashes);
  const missing = input.changedByOthers.filter((file) => differs.has(file) && !since.has(file));
  return {
    lost: missing.filter((file) => !clashes.has(file)),
    replaced: missing.filter((file) => clashes.has(file)),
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
  return Effect.all({
    changedByOthers: files([`${work}...${base}`]),
    sharedDiffers: files([work, base]),
    changedSince: files(input.tree === undefined ? [work] : [work, input.tree]),
  }).pipe(Effect.map((changes) => leftOut({ ...changes, clashes: input.clashes })));
};
