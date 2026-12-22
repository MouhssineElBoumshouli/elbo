// @effect-diagnostics effectFnOpportunity:off - one small read inside traced steps.
import * as Effect from "effect/Effect";

import type * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";
import { sharedBranch } from "./sharedBranch.ts";
import { unsharedFiles } from "./shareGit.ts";

/** Whether `folder` has work the shared project lacks; true when it cannot be told. No network. */
export const hasUnshared = (git: GitVcsDriver.GitVcsDriver["Service"], folder: string) =>
  sharedBranch(git, folder).pipe(
    Effect.flatMap((branch) =>
      branch === undefined
        ? Effect.succeed(true)
        : unsharedFiles(git, { folder, branch }).pipe(Effect.map((count) => count > 0)),
    ),
    Effect.orElseSucceed(() => true),
  );
