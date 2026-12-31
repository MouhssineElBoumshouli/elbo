// team-layer: the Git steps of undoing a message in a folder that other chats share (ownFiles.ts).
import type { CheckpointRef } from "@t3tools/contracts/baseSchemas";
import * as Arr from "effect/Array";
import * as Effect from "effect/Effect";
import type * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import type * as Path from "effect/Path";

import type * as VcsDriver from "../../vcs/VcsDriver.ts";
import { withFreeIndex } from "./freeIndex.ts";
import { ignoresCase } from "./keepFiles.ts";
import { type FolderActivity, pickOwnFiles } from "./ownFiles.ts";

export interface UndoOwnFilesInput {
  readonly cwd: string;
  /** How the folder was before the undone messages. */
  readonly before: CheckpointRef;
  /** How it was when the last of them ended; null when that was not saved. */
  readonly after: CheckpointRef | null;
  /** From the end of one undone message until the next was sent: what changed then is not theirs. */
  readonly gaps: ReadonlyArray<{ readonly ended: CheckpointRef; readonly sent: CheckpointRef }>;
  /** A gap with a message in it whose files stay was not saved: nothing is surely the undone ones'. */
  readonly gapUnsaved?: boolean;
  /** When that last message ended, in milliseconds. */
  readonly endedAt: number;
  readonly activity: FolderActivity;
}

const operation = "TeamUndo.ownFiles";
/** Keeps each command line well under Windows' limit. */
const PATHS_PER_COMMAND = 100;
/** A file the AI wrote last can carry a slightly later time than the message's own end. */
const CLOCK_SLACK_MS = 2_000;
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
  const execute = yield* withFreeIndex(git.execute, files, { operation, cwd });
  const list = (args: ReadonlyArray<string>, stdin?: string) =>
    execute({ operation, cwd, args, ...(stdin === undefined ? {} : { stdin }) }).pipe(
      Effect.map((result) => result.stdout),
    );

  const prefix = (yield* list(["rev-parse", "--show-prefix"])).replace(/\r?\n$/, "");

  const versions = Effect.fnUntraced(function* (ref: CheckpointRef, paths: ReadonlyArray<string>) {
    const found = new Map<string, { readonly mode: string; readonly id: string }>();
    for (const chunk of Arr.chunksOf(paths, PATHS_PER_COMMAND)) {
      const output = yield* list([
        "--literal-pathspecs",
        "ls-tree",
        "-r",
        "-z",
        `${ref}^{tree}`,
        "--",
        ...chunk,
      ]);
      for (const line of output.split("\0")) {
        const [info = "", file] = line.split("\t");
        const [mode = "", , id = ""] = info.split(" ");
        if (file !== undefined) found.set(file, { mode, id });
      }
    }
    return found;
  });
  const isLink = (target: string) => fileSystem.readLink(target).pipe(Effect.isSuccess);
  const kindOf = Effect.fnUntraced(function* (file: string) {
    const target = path.join(cwd, file);
    if (yield* isLink(target)) return { kind: "other", changedAt: 0 } as const;
    const info = yield* fileSystem.stat(target).pipe(Effect.option);
    if (Option.isNone(info)) return { kind: "gone", changedAt: 0 } as const;
    return {
      kind:
        info.value.type === "File" ? "file" : info.value.type === "Directory" ? "folder" : "other",
      changedAt: Option.match(info.value.mtime, { onNone: () => 0, onSome: (at) => at.getTime() }),
    } as const;
  });
  /**
   * What stands at each path now. Nothing there: no entry. No `id`: something Git would not save
   * as a plain file here, such as a folder, a link, or anything behind a link.
   */
  const current = Effect.fnUntraced(function* (paths: ReadonlyArray<string>) {
    const found = new Map<string, { readonly id?: string; readonly changedAt: number }>();
    const folders = new Map<string, "folder" | "gone" | "other">();
    const parentOf = Effect.fnUntraced(function* (file: string) {
      const parts = file.split("/").slice(0, -1);
      for (let depth = 1; depth <= parts.length; depth++) {
        const folder = parts.slice(0, depth).join("/");
        const known = folders.get(folder);
        const kind = known ?? (yield* kindOf(folder)).kind;
        const state = kind === "file" ? "other" : kind;
        folders.set(folder, state);
        if (state !== "folder") return state;
      }
      return "folder" as const;
    });
    const present: Array<{ readonly file: string; readonly changedAt: number }> = [];
    for (const file of paths) {
      const parent = yield* parentOf(file);
      if (parent === "gone") continue;
      if (parent === "other") {
        found.set(file, { changedAt: 0 });
        continue;
      }
      const { kind, changedAt } = yield* kindOf(file);
      if (kind === "file") present.push({ file, changedAt });
      else if (kind !== "gone") found.set(file, { changedAt });
    }
    if (present.length === 0) return found;
    // Git reads these names from the repository's root, wherever the command runs.
    const names = present.map(({ file }) => `${prefix}${file}\n`).join("");
    const ids = (yield* list(["hash-object", "--stdin-paths"], names)).trim().split("\n");
    for (const [index, { file, changedAt }] of present.entries()) {
      found.set(file, { id: ids[index] ?? "", changedAt });
    }
    return found;
  });
  /** Files Git was told to skip: no saved point holds them, so how they were is unknown. */
  const ignored = Effect.fnUntraced(function* (paths: ReadonlyArray<string>) {
    if (paths.length === 0) return new Set<string>();
    const { stdout } = yield* execute({
      operation,
      cwd,
      args: ["check-ignore", "-z", "--stdin"],
      stdin: paths.map((file) => `${file}\0`).join(""),
      // Git answers 1 when it ignores none of them.
      allowNonZeroExit: true,
    });
    return new Set(stdout.split("\0"));
  });

  const changedBetween = (from: CheckpointRef, to: CheckpointRef) =>
    list([
      "diff",
      "--name-only",
      "-z",
      "--no-renames",
      "--no-ext-diff",
      "--relative",
      `${from}^{commit}`,
      `${to}^{commit}`,
    ]).pipe(Effect.map((output) => output.split("\0").filter((file) => file !== "")));

  let changed: ReadonlyArray<string> = activity.mine;
  let authored: ReadonlySet<string> | null = null;
  if (after !== null) {
    const starts = [before, ...input.gaps.map((gap) => gap.sent)];
    const ends = [...input.gaps.map((gap) => gap.ended), after];
    const byMessage = yield* Effect.forEach(starts, (start, index) =>
      changedBetween(start, ends[index]!),
    );
    changed = [...new Set(byMessage.flat())];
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
  if (input.gapUnsaved === true) return changed;
  const inGaps = yield* Effect.forEach(input.gaps, ({ ended, sent }) =>
    changedBetween(ended, sent),
  );
  const picked = pickOwnFiles({
    changed,
    authored,
    inGaps: new Set(inGaps.flat()),
    activity,
    ignoreCase: yield* ignoresCase(git.execute, cwd),
  });
  const left = [...picked.left];

  const old = yield* versions(before, picked.undo);
  const ended = after === null ? undefined : yield* versions(after, picked.undo);
  // One name per line, so a name with a line break in it cannot be asked about.
  const askable = picked.undo.filter((file) => !file.includes("\n"));
  left.push(...picked.undo.filter((file) => file.includes("\n")));
  const now = yield* current(askable);
  const unsaved =
    ended === undefined ? yield* ignored(askable.filter((file) => !old.has(file))) : new Set();
  const changedLater = (file: string) => {
    const present = now.get(file);
    if (ended === undefined) {
      return present !== undefined && present.changedAt > input.endedAt + CLOCK_SLACK_MS;
    }
    const then = ended.get(file);
    // Something other than a file may only be in the way; whether it is shows after removing.
    return then === undefined ? present?.id !== undefined : present?.id !== then.id;
  };
  const putBack: string[] = [];
  const remove: string[] = [];
  for (const file of askable) {
    const was = old.get(file);
    const plain = [was, ended?.get(file)].every(
      (entry) => entry === undefined || REGULAR_FILE.test(entry.mode),
    );
    if (!plain || unsaved.has(file) || changedLater(file)) left.push(file);
    else if (was !== undefined) {
      if (now.get(file)?.id !== was.id) putBack.push(file);
    } else if (now.get(file)?.id !== undefined) remove.push(file);
    else if (now.has(file)) left.push(file);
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
  // Git would delete a folder standing where a file has to come back, with everything in it.
  const blocked = new Set(
    [...(yield* current(putBack))].flatMap(([file, { id }]) => (id === undefined ? [file] : [])),
  );
  left.push(...blocked);
  const free = putBack.filter((file) => !blocked.has(file));
  if (free.length > 0) {
    yield* list(
      [
        "--literal-pathspecs",
        "restore",
        `--source=${before}`,
        "--worktree",
        "--pathspec-from-file=-",
        "--pathspec-file-nul",
      ],
      free.map((file) => `${file}\0`).join(""),
    );
  }
  return left;
}, Effect.scoped);
