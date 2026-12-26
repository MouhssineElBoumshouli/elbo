// oxlint-disable effecttsgo/effect-fn-opportunity -- small steps inside traced ones.
// team-layer: which branch on `origin` is the shared project.
import * as Effect from "effect/Effect";

import type * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";

/** Where the last fetched shared versions are kept, one ref per branch. */
export const SHARED_VERSION_REFS = "refs/t3-team/base/";

/** Where the newest shared version is kept locally; the person's own remote branches stay as they were. */
export const sharedVersionRef = (branch: string) => `${SHARED_VERSION_REFS}${branch}`;

const ORIGIN_BRANCHES = "refs/remotes/origin/";
const USUAL_NAMES = ["main", "master", "trunk", "develop"];

/** The default branch by its name, for a folder that was not cloned and so does not know it. */
export const likelyDefault = (branches: ReadonlyArray<string>) =>
  USUAL_NAMES.find((name) => branches.includes(name)) ??
  (branches.length === 1 ? branches[0]! : "main");

/** `origin`'s default branch; undefined without a remote. */
export const sharedBranch = (git: GitVcsDriver.GitVcsDriver["Service"], cwd: string) =>
  Effect.gen(function* () {
    const run = (args: ReadonlyArray<string>) =>
      git.execute({ operation: "TeamMerging.base", cwd, args, allowNonZeroExit: true });
    if ((yield* run(["remote", "get-url", "origin"])).exitCode !== 0) return undefined;
    const head = yield* run(["symbolic-ref", "--quiet", "--short", "refs/remotes/origin/HEAD"]);
    const name = head.stdout.trim();
    if (head.exitCode === 0 && name.startsWith("origin/")) return name.slice("origin/".length);
    const known = yield* run(["for-each-ref", "--format=%(refname:lstrip=3)", ORIGIN_BRANCHES]);
    return likelyDefault(known.stdout.split("\n").filter((branch) => branch !== ""));
  });
