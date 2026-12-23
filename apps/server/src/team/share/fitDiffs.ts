// @effect-diagnostics effectFnOpportunity:off - one small step inside a traced one.
// team-layer: both sides' changes as text for the message that asks an AI to fit them together. In
// "Ask before commands" every command stops for the person, so the AI should not need any to see them.
import * as Effect from "effect/Effect";

import type * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";
import { QUIET_GIT_ENV } from "../quietGit.ts";

/** A longer change is looked up by the AI itself. */
const MAX_DIFF_CHARS = 16_000;

export interface FitDiffs {
  readonly theirs: string | undefined;
  readonly mine: string | undefined;
}

export const fitDiffs = (
  git: GitVcsDriver.GitVcsDriver["Service"],
  input: { readonly folder: string; readonly base: string; readonly work: string },
) => {
  const diff = (range: string) =>
    git
      .execute({
        operation: "TeamShare.fitDiffs",
        cwd: input.folder,
        args: ["diff", "--no-color", "--no-ext-diff", range],
        env: QUIET_GIT_ENV,
      })
      .pipe(
        Effect.map(({ stdout }) =>
          stdout.trim() === "" || stdout.length > MAX_DIFF_CHARS ? undefined : stdout.trimEnd(),
        ),
        Effect.orElseSucceed(() => undefined),
      );
  return Effect.all({
    theirs: diff(`${input.work}...${input.base}`),
    mine: diff(`${input.base}...${input.work}`),
  });
};
