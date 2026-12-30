// oxlint-disable effecttsgo/effect-fn-opportunity -- small steps inside traced ones.
// team-layer: keys typed inside ordinary files. Only shapes that are always a secret: a key made to
// be public, such as Firebase's "AIza…", would block a share with no way out.
import * as Effect from "effect/Effect";

import type * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";
import { QUIET_GIT_ENV } from "../quietGit.ts";
import { ShareGitError } from "./shareGitError.ts";

/** Not inside a longer word: `task-` before a version's id is no key. */
const START = "(^|[^A-Za-z0-9_-])";

/** Installed packages carry their own test keys. */
export const OWN_FILES = [":/", ":(top,exclude,glob)**/node_modules/**"];

/** POSIX extended, for `git grep -E` and `git log -G`. */
export const KEY_SHAPE = [
  `${START}sk-(ant|proj|svcacct|admin|or-v1)-[A-Za-z0-9_-]{20,}`,
  `${START}sk-[A-Za-z0-9]{40,}`,
  `${START}gsk_[A-Za-z0-9]{40,}`,
  "[sr]k_live_[A-Za-z0-9]{16,}",
  "gh[pousr]_[A-Za-z0-9]{30,}",
  "github_pat_[A-Za-z0-9_]{30,}",
  "glpat-[A-Za-z0-9_-]{20,}",
  "xox[abprs]-[A-Za-z0-9-]{20,}",
  "npm_[A-Za-z0-9]{36}",
  "hf_[A-Za-z0-9]{30,}",
  "AKIA[0-9A-Z]{16}",
  // A key goes on after its first line; a text that only names that line does not.
  "-----BEGIN [A-Z ]*PRIVATE KEY-----(\\\\n|[[:space:]]*$)",
  // A sign-in in .npmrc, unless it reads `${NPM_TOKEN}`.
  ":_(authToken|password|auth)[[:space:]]*=[[:space:]]*[^$[:space:]]",
].join("|");

interface Since {
  readonly folder: string;
  readonly base: string;
}

const reader =
  (git: GitVcsDriver.GitVcsDriver["Service"], folder: string) => (args: ReadonlyArray<string>) =>
    git
      .execute({
        operation: "TeamShare.keysInFiles",
        cwd: folder,
        args,
        env: QUIET_GIT_ENV,
        allowNonZeroExit: true,
      })
      .pipe(
        Effect.flatMap((result) =>
          // `git grep` ends with 1 when nothing matched.
          result.exitCode <= 1
            ? Effect.succeed(result.stdout)
            : Effect.fail(new ShareGitError({ detail: "The chat's files could not be read." })),
        ),
        Effect.catchTag("GitCommandError", () =>
          Effect.fail(new ShareGitError({ detail: "The chat's files could not be read." })),
        ),
      );

const GREP = ["grep", "-l", "-z", "-I", "--full-name", "-E", "-e", KEY_SHAPE];
const names = (output: string) => output.split("\0").filter((path) => path !== "");

/** Every file that holds a key now, saved in Git or not. */
export const keysInFolder = (git: GitVcsDriver.GitVcsDriver["Service"], folder: string) =>
  reader(git, folder)([...GREP, "--untracked", "--", ...OWN_FILES]).pipe(Effect.map(names));

/** Files that hold a key now, and did not where this chat started nor in the shared version. */
export const keysNow = (git: GitVcsDriver.GitVcsDriver["Service"], input: Since) =>
  Effect.gen(function* () {
    const read = reader(git, input.folder);
    const now = yield* keysInFolder(git, input.folder);
    if (now.length === 0) return now;
    const start = (yield* read(["merge-base", input.base, "HEAD"])).trim() || input.base;
    const known = yield* Effect.forEach([...new Set([start, input.base])], (version) =>
      read([...GREP, version, "--", ...OWN_FILES]).pipe(
        Effect.map((output) => names(output).map((path) => path.slice(version.length + 1))),
      ),
    );
    const before = new Set(known.flat());
    return now.filter((path) => !before.has(path));
  });

/** Whether a saved version of this chat added or removed a key: a pushed version keeps it. */
export const keysInHistory = (git: GitVcsDriver.GitVcsDriver["Service"], input: Since) =>
  reader(
    git,
    input.folder,
  )(["log", "--format=%H", `-G${KEY_SHAPE}`, `${input.base}..HEAD`, "--", ...OWN_FILES]).pipe(
    Effect.map((output) => output.trim() !== ""),
  );
