// team-layer: the Git steps of keeping what an earlier undo kept (keptEarlier.ts). They only write
// a saved point: how the folder was, with the kept files as they are now. Going back to that point
// is then an ordinary restore, which changes every folder or none.
import type { CheckpointRef } from "@t3tools/contracts/baseSchemas";
import * as Effect from "effect/Effect";
import type * as FileSystem from "effect/FileSystem";
import type * as Path from "effect/Path";

import type { VcsError } from "@t3tools/contracts/vcs";
import * as VcsDriver from "../../vcs/VcsDriver.ts";
import { madeOnVersion } from "../share/followRewind.ts";
import { type Change, GONE, parseChanges, pickKept } from "./keptEarlier.ts";

/** Between two saved points. Each end names the refs that may hold it, best first. */
export interface RefStretch {
  readonly from: ReadonlyArray<CheckpointRef>;
  readonly to: ReadonlyArray<CheckpointRef>;
}

export interface KeepFilesInput {
  readonly cwd: string;
  /** The point to go back to. */
  readonly target: CheckpointRef;
  /** The folder now. */
  readonly now: CheckpointRef;
  /** What to save the result as. Not written when either of those is missing. */
  readonly into: CheckpointRef;
  readonly kept: ReadonlyArray<RefStretch>;
  readonly undone: ReadonlyArray<RefStretch>;
}

type Execute = VcsDriver.VcsDriver["Service"]["execute"];

const operation = "TeamUndo.keepFiles";

/** Whether two spellings of one name are one file here, as Git found when it made the folder. */
export const ignoresCase = (execute: Execute, cwd: string) =>
  execute({
    operation,
    cwd,
    args: ["config", "--type=bool", "--default=false", "--get", "core.ignorecase"],
  }).pipe(Effect.map(({ stdout }) => stdout.trim() === "true"));

/** Answers with the files that stay although an undone message changed them too. */
export const keepFiles: (
  git: {
    readonly execute: Execute;
    readonly listSubmodules: (cwd: string) => Effect.Effect<ReadonlyArray<string>, VcsError>;
  },
  files: { readonly fileSystem: FileSystem.FileSystem; readonly path: Path.Path },
  input: KeepFilesInput,
) => Effect.Effect<ReadonlyArray<string>, VcsError> = Effect.fn("TeamUndo.keepFiles")(function* (
  git,
  files,
  input,
) {
  const { cwd, target, now, into } = input;
  const { fileSystem, path } = files;
  const run = (args: ReadonlyArray<string>, stdin?: string, env?: NodeJS.ProcessEnv) =>
    git.execute({
      operation,
      cwd,
      args,
      maxOutputBytes: VcsDriver.CHECKPOINT_DIFF_MAX_OUTPUT_BYTES,
      outputMode: "error",
      ...(stdin === undefined ? {} : { stdin }),
      ...(env === undefined ? {} : { env }),
    });
  const commitAt = (revision: string) =>
    git
      .execute({
        operation,
        cwd,
        args: ["rev-parse", "--verify", "--quiet", `${revision}^{commit}`],
        allowNonZeroExit: true,
      })
      .pipe(Effect.map(({ stdout }) => stdout.trim()));
  const firstSaved = Effect.fnUntraced(function* (refs: ReadonlyArray<CheckpointRef>) {
    for (const ref of refs) if ((yield* commitAt(ref)) !== "") return ref;
    return null;
  });
  if ((yield* commitAt(target)) === "" || (yield* commitAt(now)) === "") return [];

  const compare = ["diff-tree", "--raw", "-r", "-z", "--no-renames", "--ignore-submodules=none"];
  const diffTree = ["-c", "diff.relative=false", ...compare];
  /**
   * How each changed path was left. Null when one of the points is lost, or a name in between
   * cannot be read.
   */
  const changedIn = Effect.fnUntraced(function* (stretches: ReadonlyArray<RefStretch>) {
    const changed = new Map<string, Change>();
    for (const stretch of stretches) {
      const from = yield* firstSaved(stretch.from);
      const to = yield* firstSaved(stretch.to);
      if (from === null || to === null) return null;
      const difference = yield* run([...diffTree, `${from}^{tree}`, `${to}^{tree}`]);
      if (difference.stdoutInvalidUtf8) return null;
      for (const change of parseChanges(difference.stdout)) changed.set(change.path, change);
    }
    return changed;
  });

  const difference = yield* run([...diffTree, `${target}^{tree}`, `${now}^{tree}`]);
  const kept = difference.stdoutInvalidUtf8 ? null : yield* changedIn(input.kept);
  const names = yield* git.execute({
    operation,
    cwd,
    args: ["ls-tree", "-r", "-z", "--name-only", "--full-tree", target],
    maxOutputBytes: VcsDriver.CHECKPOINT_DIFF_MAX_OUTPUT_BYTES,
  });
  const { stay, mixed } = pickKept({
    changes: parseChanges(difference.stdout),
    inTarget:
      names.stdoutTruncated || names.stdoutInvalidUtf8
        ? null
        : names.stdout.split("\0").filter((name) => name !== ""),
    kept,
    undone: yield* changedIn(input.undone),
    ignoreCase: yield* ignoresCase(git.execute, cwd),
  });

  const withKept = Effect.gen(function* () {
    const directory = yield* fileSystem
      .makeTempDirectoryScoped({ prefix: "t3-undo-kept-" })
      .pipe(Effect.orDie);
    const env = { GIT_INDEX_FILE: path.join(directory, "index") };
    yield* run(["read-tree", `${target}^{tree}`], undefined, env);
    // Removals first: a folder can have taken the place of a file.
    const entries = stay.toSorted((a, b) => Number(b.mode === GONE) - Number(a.mode === GONE));
    yield* run(
      ["update-index", "-z", "--add", "--replace", "--index-info"],
      entries.map(({ mode, id, path: name }) => `${mode} ${id}\t${name}\0`).join(""),
      env,
    );
    return (yield* run(["write-tree"], undefined, env)).stdout.trim();
  });
  // Not known: then the folder's own tree also has the names that could not be read.
  const tree = kept === null ? `${now}^{tree}` : yield* withKept;
  // followRewind.ts takes the branch back to this version when the files lack something shared.
  const madeOn = yield* madeOnVersion(git.execute, { cwd, checkpoint: target });
  const parent = madeOn?.version ?? (yield* commitAt(`${target}^1`));
  const commit = yield* run([
    "commit-tree",
    tree,
    ...(parent === "" ? [] : ["-p", parent]),
    "-m",
    `t3 checkpoint ref=${into}`,
  ]);
  yield* run(["-c", "core.hooksPath=/dev/null", "update-ref", into, commit.stdout.trim()]);

  const prefix = (yield* run(["rev-parse", "--show-prefix"])).stdout.replace(/\r?\n$/, "");
  const inFolder = mixed.map((name) =>
    name.startsWith(prefix) ? name.slice(prefix.length) : name,
  );
  // A folder's saved points name a submodule's commit only; its files have points of their own.
  const inSubmodules = yield* Effect.forEach(yield* git.listSubmodules(cwd), (submodule) =>
    Effect.map(keepFiles(git, files, { ...input, cwd: submodule }), (names) =>
      names.map((name) => `${path.relative(cwd, submodule).replaceAll("\\", "/")}/${name}`),
    ),
  );
  return [...inFolder, ...inSubmodules.flat()];
}, Effect.scoped);
