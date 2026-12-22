// team-layer: the Git steps of undoing a message in a folder that other chats share (ownFiles.ts).
import type { CheckpointRef } from "@t3tools/contracts";
import * as Arr from "effect/Array";
import * as Effect from "effect/Effect";
import type * as FileSystem from "effect/FileSystem";
import type * as Path from "effect/Path";

import type * as VcsDriver from "../../vcs/VcsDriver.ts";
import { type FolderActivity, pickOwnFiles } from "./ownFiles.ts";

export interface UndoOwnFilesInput {
  readonly cwd: string;
  /** How the folder was before the undone messages. */
  readonly before: CheckpointRef;
  /** How it was when the last of them ended; null when that was not saved. */
  readonly after: CheckpointRef | null;
  readonly activity: FolderActivity;
}

const operation = "TeamUndo.ownFiles";
/** Keeps each command line well under Windows' limit. */
const PATHS_PER_COMMAND = 100;
const REGULAR_FILE = /^100/;

/** Puts this chat's files back; answers with the changed files it left as they are. */
export const undoOwnFiles = Effect.fn("TeamUndo.undoOwnFiles")(function* (
  git: {
    readonly execute: VcsDriver.VcsDriver["Service"]["execute"];
    readonly listAuthoredPaths: VcsDriver.VcsCheckpointOps["listAuthoredPaths"];
  },
  files: { readonly fileSystem: FileSystem.FileSystem; readonly path: Path.Path },
  input: UndoOwnFilesInput,
) {
  const { cwd, before, after, activity } = input;
  const { fileSystem, path } = files;
  const list = (args: ReadonlyArray<string>, stdin?: string) =>
    git
      .execute({ operation, cwd, args, ...(stdin === undefined ? {} : { stdin }) })
      .pipe(Effect.map((result) => result.stdout));

  const prefix = (yield* list(["rev-parse", "--show-prefix"])).replace(/\r?\n$/, "");

  const versions = Effect.fnUntraced(function* (ref: CheckpointRef, paths: ReadonlyArray<string>) {
    const found = new Map<string, { readonly mode: string; readonly id: string }>();
    for (const chunk of Arr.chunksOf(paths, PATHS_PER_COMMAND)) {
      const output = yield* list(["ls-tree", "-r", "-z", `${ref}^{tree}`, "--", ...chunk]);
      for (const line of output.split("\0")) {
        const [info = "", file] = line.split("\t");
        const [mode = "", , id = ""] = info.split(" ");
        if (file !== undefined) found.set(file, { mode, id });
      }
    }
    return found;
  });
  /** What each file holds now, as Git would save it; undefined when it is gone or not a file. */
  const current = Effect.fnUntraced(function* (paths: ReadonlyArray<string>) {
    const present = yield* Effect.filter(paths, (file) =>
      fileSystem.stat(path.join(cwd, file)).pipe(
        Effect.map((info) => info.type === "File"),
        Effect.orElseSucceed(() => false),
      ),
    );
    if (present.length === 0) return new Map<string, string>();
    // Git reads these names from the repository's root, wherever the command runs.
    const names = present.map((file) => `${prefix}${file}\n`).join("");
    const ids = (yield* list(["hash-object", "--stdin-paths"], names)).trim().split("\n");
    return new Map(present.map((file, index) => [file, ids[index] ?? ""]));
  });

  let changed: ReadonlyArray<string> = activity.mine;
  let authored: ReadonlySet<string> | null = null;
  if (after !== null) {
    const diff = ["diff", "--name-only", "-z", "--no-renames", "--no-ext-diff", "--relative"];
    changed = (yield* list([...diff, `${before}^{commit}`, `${after}^{commit}`]))
      .split("\0")
      .filter((file) => file !== "");
    const inRepository = yield* git.listAuthoredPaths({
      cwd,
      fromCheckpointRef: before,
      toCheckpointRef: after,
    });
    if (inRepository !== null) {
      authored = new Set(
        [...inRepository].flatMap((file) =>
          file.startsWith(prefix) ? [file.slice(prefix.length)] : [],
        ),
      );
    }
  }
  const picked = pickOwnFiles({ changed, authored, activity, ignoreCase: path.sep === "\\" });
  const left = [...picked.left];

  const old = yield* versions(before, picked.undo);
  const ended = after === null ? undefined : yield* versions(after, picked.undo);
  // One name per line, so a name with a line break in it cannot be asked about.
  const now = yield* current(picked.undo.filter((file) => !file.includes("\n")));
  const putBack: string[] = [];
  const remove: string[] = [];
  for (const file of picked.undo) {
    const was = old.get(file);
    const then = ended?.get(file);
    const plain = [was, then].every(
      (entry) => entry === undefined || REGULAR_FILE.test(entry.mode),
    );
    if (!plain || file.includes("\n") || (ended !== undefined && now.get(file) !== then?.id)) {
      left.push(file);
    } else if (was === undefined) {
      if (now.has(file)) remove.push(file);
    } else if (now.get(file) !== was.id) {
      putBack.push(file);
    }
  }

  if (putBack.length > 0) {
    yield* list(
      [
        "restore",
        `--source=${before}`,
        "--worktree",
        "--pathspec-from-file=-",
        "--pathspec-file-nul",
      ],
      putBack.map((file) => `:(literal)${file}\0`).join(""),
    );
  }
  for (const file of remove) {
    yield* fileSystem.remove(path.join(cwd, file), { force: true }).pipe(Effect.ignore);
    // Folders the message made for its files go with them; one with something in it stays.
    let folder = path.dirname(file);
    while (folder !== "." && folder !== path.dirname(folder)) {
      const entries = yield* fileSystem
        .readDirectory(path.join(cwd, folder))
        .pipe(Effect.orElseSucceed(() => ["unknown"]));
      if (entries.length > 0) break;
      yield* fileSystem.remove(path.join(cwd, folder), { recursive: true }).pipe(Effect.ignore);
      folder = path.dirname(folder);
    }
  }
  return left;
});
