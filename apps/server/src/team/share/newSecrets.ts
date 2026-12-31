// oxlint-disable effecttsgo/effect-fn-opportunity -- small steps inside traced ones.
// team-layer: the files with passwords or keys a share would bring into the project. Looked for in
// the files and in the chat's saved versions: a pushed version keeps a file deleted after it.
import * as Effect from "effect/Effect";

import type * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";
import { QUIET_GIT_ENV } from "../quietGit.ts";
import { KEY_SHAPE, OWN_FILES, keysInFolder, keysInHistory, keysNow } from "./keysInFiles.ts";
import { ShareGitError } from "./shareGitError.ts";
import { secretFiles } from "./shareRules.ts";
import { replaceError } from "../replaceError.ts";

const LIST = ["--name-only", "--no-renames", "--diff-filter=A", "-z"];

const reader = (git: GitVcsDriver.GitVcsDriver["Service"], folder: string) => {
  return (args: ReadonlyArray<string>) =>
    git.execute({ operation: "TeamShare.newSecrets", cwd: folder, args, env: QUIET_GIT_ENV }).pipe(
      Effect.map((result) => result.stdout.split("\0").filter((path) => path !== "")),
      replaceError(() => new ShareGitError({ detail: "The chat's new files could not be read." })),
    );
};

interface Since {
  readonly folder: string;
  /** The shared version: what it holds already is not this chat's to answer for. */
  readonly base: string;
}

/** New secrets in the files as they are now, saved or not. */
export const secretsNow = (git: GitVcsDriver.GitVcsDriver["Service"], input: Since) =>
  Effect.gen(function* () {
    const read = reader(git, input.folder);
    const unsaved = yield* read(["ls-files", "--others", "--exclude-standard", "-z"]);
    // Saved by an agent already, or added with `git add`, and still in the folder.
    const tracked = yield* read(["diff", ...LIST, "--merge-base", input.base]);
    const withKeys = yield* keysNow(git, input);
    const found = secretFiles([...new Set([...unsaved, ...tracked])]);
    if (found.length === 0) return withKeys;
    const shared = new Set(
      yield* read([
        "--literal-pathspecs",
        "ls-tree",
        "-r",
        "--name-only",
        "-z",
        input.base,
        "--",
        ...found,
      ]),
    );
    return [...new Set([...found.filter((path) => !shared.has(path)), ...withKeys])];
  });

/** Files with secrets in a project about to get its first saved version. */
export const secretsBeforeFirstVersion = (
  git: GitVcsDriver.GitVcsDriver["Service"],
  folder: string,
) =>
  Effect.gen(function* () {
    const files = yield* reader(
      git,
      folder,
    )(["ls-files", "--cached", "--others", "--exclude-standard", "-z"]);
    return [...new Set([...secretFiles(files), ...(yield* keysInFolder(git, folder))])];
  });

/** New secrets the Commit button would save: in the files picked, or in all of them. */
export const secretsToCommit = (
  git: GitVcsDriver.GitVcsDriver["Service"],
  folder: string,
  picked: ReadonlyArray<string> | undefined,
) =>
  secretsNow(git, { folder, base: "HEAD" }).pipe(
    // Without a first version there is no HEAD to compare with.
    Effect.catch(() => secretsBeforeFirstVersion(git, folder)),
    Effect.map((found) =>
      picked === undefined ? found : found.filter((path) => picked.includes(path)),
    ),
    // A folder that cannot be read says so itself when it is committed.
    Effect.orElseSucceed((): ReadonlyArray<string> => []),
  );

/** The saved versions GitHub does not have yet; all of them when nothing was ever uploaded. */
export const NOT_UPLOADED = ["HEAD", "--not", "--remotes=origin"];

/** Files with secrets in the saved versions an upload would send, also files deleted since. */
export const secretsInVersions = (
  git: GitVcsDriver.GitVcsDriver["Service"],
  folder: string,
  versions: ReadonlyArray<string>,
) =>
  Effect.gen(function* () {
    const read = reader(git, folder);
    const log = ["log", "--format=", "--name-only", "--no-renames", "-z"];
    const added = yield* read([...log, "--diff-filter=A", ...versions]);
    const withKeys = yield* read([...log, `-G${KEY_SHAPE}`, ...versions, "--", ...OWN_FILES]);
    const files = secretFiles(added.map((path) => path.trimStart()));
    return [...new Set([...files, ...withKeys.map((path) => path.trimStart())])];
  });

/** Whether one of the chat's saved versions holds a new secret, also one deleted since. */
export const secretsInHistory = (git: GitVcsDriver.GitVcsDriver["Service"], input: Since) =>
  reader(
    git,
    input.folder,
  )(["log", "--format=", "--diff-merges=combined", ...LIST, `${input.base}..HEAD`]).pipe(
    // `-z` leaves the line break after each version on the first name.
    Effect.map((paths) => secretFiles(paths.map((path) => path.trimStart())).length > 0),
    Effect.flatMap((found) => (found ? Effect.succeed(true) : keysInHistory(git, input))),
  );
