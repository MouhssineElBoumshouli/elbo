// oxlint-disable effecttsgo/effect-fn-opportunity -- small steps inside traced ones.
// team-layer: the Git steps of "Share", in a chat's own worktree.
//
// A share is one merge commit on top of the newest shared version, whose second parent is the
// chat's work. So the shared branch only ever moves forward (a plain push, never forced), the
// chat's branch can follow it without rewriting anything, and undoing a share is putting back the
// tree of its first parent.
//
// Each step reads what is there before acting: a share that stopped halfway is finished, not
// repeated, by the next one.
import * as Effect from "effect/Effect";

import type * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";
import { fetchIntoHiddenRef, mergeTree } from "../mergeTree.ts";
import { QUIET_GIT_ENV } from "../quietGit.ts";
import { sharedVersionRef } from "./sharedBranch.ts";
import { secretsInHistory, secretsNow } from "./newSecrets.ts";
import { ShareGitError } from "./shareGitError.ts";
import { type PushAnswer, readPush } from "./shareRules.ts";

const GIT_TIMEOUT_MS = 120_000;

type Git = GitVcsDriver.GitVcsDriver["Service"];

export interface ShareCopy {
  /** The chat's own worktree. */
  readonly folder: string;
  /** The shared branch on `origin`. */
  readonly branch: string;
}

export interface ReadyShare {
  readonly _tag: "Ready";
  /** The shared version it goes on top of. */
  readonly base: string;
  /** The chat's work. */
  readonly work: string;
  /** The combined result, as a commit nobody has yet. */
  readonly commit: string;
  readonly tree: string;
  /** Others shared since this chat last had the shared version. */
  readonly othersShared: boolean;
}

export type PreparedShare =
  | ReadyShare
  | { readonly _tag: "NothingToShare" }
  | { readonly _tag: "Secrets"; readonly files: ReadonlyArray<string> }
  | {
      readonly _tag: "Clash";
      readonly base: string;
      readonly work: string;
      readonly files: ReadonlyArray<string>;
    };

export type UndoAnswer =
  | { readonly _tag: "Undone"; readonly commit: string }
  /** Someone shared after it: taking it out could break their work. */
  | { readonly _tag: "OthersSharedSince" }
  | Exclude<PushAnswer, { readonly _tag: "Pushed" | "Moved" }>;

const steps = (git: Git, folder: string) => {
  const run = (args: ReadonlyArray<string>) =>
    git
      .execute({
        operation: "TeamShare",
        cwd: folder,
        args,
        env: QUIET_GIT_ENV,
        allowNonZeroExit: true,
        timeoutMs: GIT_TIMEOUT_MS,
      })
      .pipe(
        Effect.mapError(
          (error) => new ShareGitError({ detail: `Git could not run: ${error.message}` }),
        ),
      );
  const must = (args: ReadonlyArray<string>, detail: string) =>
    run(args).pipe(
      Effect.flatMap((result) =>
        result.exitCode === 0
          ? Effect.succeed(result.stdout.trim())
          : Effect.fail(
              new ShareGitError({
                detail: `${detail} ${result.stderr.trim().split("\n").at(-1) ?? ""}`.trim(),
              }),
            ),
      ),
    );
  const isAncestor = (older: string, newer: string) =>
    run(["merge-base", "--is-ancestor", older, newer]).pipe(
      Effect.map((result) => result.exitCode === 0),
    );
  const push = (commit: string, branch: string) =>
    run(["push", "--quiet", "origin", `${commit}:refs/heads/${branch}`]).pipe(Effect.map(readPush));
  return { run, must, isAncestor, push };
};

/** The newest shared version, fetched now. */
const fetchShared = (git: Git, copy: ShareCopy) =>
  Effect.gen(function* () {
    const ref = sharedVersionRef(copy.branch);
    if (!(yield* fetchIntoHiddenRef(git, copy.folder, copy.branch, ref))) {
      return yield* new ShareGitError({
        detail: "The shared project could not be reached. Check your connection and try again.",
      });
    }
    return yield* steps(git, copy.folder).must(
      ["rev-parse", "--verify", `${ref}^{commit}`],
      "The shared version could not be read.",
    );
  });

/** Saves the chat's work and combines it with the newest shared version. Changes nothing shared. */
export const prepareShare = Effect.fn("TeamShare.prepare")(function* (
  git: Git,
  input: ShareCopy & { readonly message: string },
) {
  const { run, must, isAncestor } = steps(git, input.folder);
  const merging = yield* run(["rev-parse", "-q", "--verify", "MERGE_HEAD"]);
  if (merging.exitCode === 0) {
    return yield* new ShareGitError({
      detail: "A fix is still waiting in this chat. Finish it or undo it first.",
    });
  }
  const base = yield* fetchShared(git, input);
  const files = yield* secretsNow(git, { folder: input.folder, base });
  if (files.length > 0) return { _tag: "Secrets", files } satisfies PreparedShare;

  const status = yield* must(["status", "--porcelain"], "The chat's changes could not be read.");
  if (status.length > 0) {
    yield* must(["add", "-A"], "The chat's work could not be saved.");
    yield* must(
      ["commit", "--no-verify", "-q", "-m", input.message],
      "The chat's work could not be saved.",
    );
  }
  const work = yield* must(["rev-parse", "HEAD"], "The chat's copy has no version yet.");
  const merged = yield* mergeTree(git, input.folder, base, work);
  if (merged === undefined) {
    return yield* new ShareGitError({ detail: "Git could not combine this with the project." });
  }
  if (merged.conflicts.length > 0) {
    return {
      _tag: "Clash",
      base,
      work,
      files: merged.conflicts.map((conflict) => conflict.path),
    } satisfies PreparedShare;
  }
  const baseTree = yield* must(["rev-parse", `${base}^{tree}`], "The project could not be read.");
  if (merged.tree === baseTree) {
    // Everything here is in the project already, so the copy can simply join it.
    yield* must(
      ["merge", "--quiet", "--no-verify", "--no-edit", base],
      "The chat's copy could not catch up.",
    );
    return { _tag: "NothingToShare" } satisfies PreparedShare;
  }
  const saved = (yield* secretsInHistory(git, { folder: input.folder, base }))
    ? yield* withoutHistory(git, { folder: input.folder, base, message: input.message })
    : work;
  const commit = yield* must(
    ["commit-tree", merged.tree, "-p", base, "-p", saved, "-m", input.message],
    "The share could not be prepared.",
  );
  return {
    _tag: "Ready",
    base,
    work,
    commit,
    tree: merged.tree,
    othersShared: !(yield* isAncestor(base, work)),
  } satisfies PreparedShare;
});

/** The chat's work as one version, without the ones before it: one of those holds a secret. */
const withoutHistory = (
  git: Git,
  input: Omit<ShareCopy, "branch"> & { readonly base: string; readonly message: string },
) =>
  Effect.gen(function* () {
    const { must } = steps(git, input.folder);
    const detail = "The share could not be prepared.";
    const from = yield* must(["merge-base", input.base, "HEAD"], detail);
    return yield* must(["commit-tree", "HEAD^{tree}", "-p", from, "-m", input.message], detail);
  });

/** Puts a prepared share into the shared project, then moves the chat's copy onto it. */
export const publishShare = Effect.fn("TeamShare.publish")(function* (
  git: Git,
  input: ShareCopy & { readonly share: Pick<ReadyShare, "base" | "commit" | "work"> },
) {
  const { run, push, isAncestor } = steps(git, input.folder);
  const answer = yield* push(input.share.commit, input.branch);
  if (answer._tag === "Failed") {
    // Servers word "someone was first" in many ways; the shared version itself tells.
    const tip = yield* fetchShared(git, input).pipe(Effect.orElseSucceed(() => input.share.base));
    if (tip !== input.share.base) return { _tag: "Moved" } satisfies PushAnswer;
  }
  if (answer._tag === "Pushed") {
    yield* run(["update-ref", sharedVersionRef(input.branch), input.share.commit]);
    // Both are refused when the chat edited one of these files meanwhile: the next share brings it.
    const follows = yield* isAncestor(input.share.work, input.share.commit);
    yield* run(
      follows
        ? ["merge", "--ff-only", "--quiet", input.share.commit]
        : ["reset", "--keep", "--quiet", input.share.commit],
    );
  }
  return answer;
});

/**
 * Takes the newest share out of the project again. The chat keeps the change in its own copy, as
 * unsaved work on top of the version without it, so it can be changed and shared again.
 */
export const undoShare = Effect.fn("TeamShare.undo")(function* (
  git: Git,
  input: ShareCopy & { readonly commit: string; readonly message: string },
) {
  const { must, run, isAncestor, push } = steps(git, input.folder);
  if ((yield* fetchShared(git, input)) !== input.commit) {
    return { _tag: "OthersSharedSince" } satisfies UndoAnswer;
  }
  const commit = yield* must(
    ["commit-tree", `${input.commit}^1^{tree}`, "-p", input.commit, "-m", input.message],
    "The undo could not be prepared.",
  );
  const answer = yield* push(commit, input.branch);
  if (answer._tag === "Moved") return { _tag: "OthersSharedSince" } satisfies UndoAnswer;
  if (answer._tag !== "Pushed") return answer satisfies UndoAnswer;
  yield* run(["update-ref", sharedVersionRef(input.branch), commit]);
  if (yield* isAncestor(input.commit, "HEAD")) {
    yield* must(["reset", "-q", "--mixed", commit], "The chat's copy could not follow the undo.");
  }
  return { _tag: "Undone", commit } satisfies UndoAnswer;
});

/** Moves a copy with nothing of its own onto the newest shared version; leaves any other alone. */
export const takeLatest = Effect.fn("TeamShare.takeLatest")(function* (git: Git, copy: ShareCopy) {
  const { run } = steps(git, copy.folder);
  if ((yield* mergingWith(git, copy.folder)) !== undefined) return;
  if ((yield* unsharedFiles(git, copy)) > 0) return;
  yield* fetchShared(git, copy);
  // Not only fast-forward: a copy can have versions of its own that hold nothing new.
  yield* run(["merge", "--quiet", "--no-verify", "--no-edit", sharedVersionRef(copy.branch)]);
});

/**
 * Brings the project's own folder to a version just shared, so opening the project shows it. Only
 * forward, and Git refuses when that would touch a file with unsaved changes; then it stays behind
 * and the Team page offers it.
 */
export const followInProjectFolder = Effect.fn("TeamShare.followInProject")(function* (
  git: Git,
  input: ShareCopy & { readonly commit: string },
) {
  const list = yield* steps(git, input.folder).run(["worktree", "list", "--porcelain"]);
  const folder = /^worktree (.+)$/mu.exec(list.stdout)?.[1];
  if (folder === undefined) return;
  const { run } = steps(git, folder);
  const current = yield* run(["symbolic-ref", "--quiet", "--short", "HEAD"]);
  if (current.stdout.trim() !== input.branch) return;
  yield* run(["merge", "--ff-only", "--quiet", input.commit]);
});

/** How many files differ from the shared version this chat started from; no network. */
export const unsharedFiles = Effect.fn("TeamShare.unshared")(function* (
  git: Git,
  input: ShareCopy,
) {
  const { run } = steps(git, input.folder);
  for (const shared of [sharedVersionRef(input.branch), `refs/remotes/origin/${input.branch}`]) {
    const from = yield* run(["merge-base", shared, "HEAD"]);
    if (from.exitCode !== 0) continue;
    const changed = yield* run(["diff", "--name-only", "-z", from.stdout.trim()]);
    const added = yield* run(["ls-files", "--others", "--exclude-standard", "-z"]);
    const files = `${changed.stdout}\0${added.stdout}`.split("\0").filter((path) => path !== "");
    return new Set(files).size;
  }
  return 0;
});

/** Whether `commit` is still the newest shared version, as last fetched. */
export const isNewestShared = Effect.fn("TeamShare.isNewest")(function* (
  git: Git,
  input: ShareCopy & { readonly commit: string },
) {
  const tip = yield* steps(git, input.folder).run([
    "rev-parse",
    "--verify",
    "--quiet",
    sharedVersionRef(input.branch),
  ]);
  return tip.stdout.trim() === input.commit;
});

/** What others put into the shared version since this chat's work split from it, newest first. */
export const sharedSince = Effect.fn("TeamShare.sharedSince")(function* (
  git: Git,
  input: { readonly folder: string; readonly base: string; readonly work: string },
) {
  const { run } = steps(git, input.folder);
  const me = (yield* run(["config", "user.name"])).stdout.trim();
  const log = yield* run([
    "log",
    "--first-parent",
    "--format=%an%x1f%s",
    `${input.work}..${input.base}`,
  ]);
  const shared = log.stdout
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => {
      const [by = "", title = ""] = line.split("\x1f");
      return { by, title };
    });
  return {
    shared,
    others: [...new Set(shared.map((entry) => entry.by))].filter((by) => by !== me),
  };
});

/**
 * Starts fitting the chat's saved work onto the shared version, as a merge that is not committed.
 * After a clash the files are the shared version's, without conflict markers: the AI adds the
 * chat's change to them again.
 */
export const startFit = Effect.fn("TeamShare.startFit")(function* (
  git: Git,
  input: {
    readonly folder: string;
    readonly base: string;
    readonly work: string;
    readonly kind: "clash" | "clean";
  },
) {
  const { run, must } = steps(git, input.folder);
  yield* run(["merge", "--no-commit", "--no-ff", "--no-edit", input.base]);
  if ((yield* mergingWith(git, input.folder)) !== input.base) {
    return yield* new ShareGitError({ detail: "Git could not start combining the two versions." });
  }
  if (input.kind === "clash") {
    yield* must(["read-tree", "-u", "--reset", input.base], "The files could not be prepared.");
  }
});

/**
 * Back to the chat's own version from before the fitting, also when the AI committed the result.
 * `work` holds everything the copy had then, so only the fitting itself is dropped.
 */
export const leaveFit = Effect.fn("TeamShare.leaveFit")(function* (
  git: Git,
  input: { readonly folder: string; readonly work: string },
) {
  const { must, isAncestor } = steps(git, input.folder);
  if (!(yield* isAncestor(input.work, "HEAD"))) {
    return yield* new ShareGitError({
      detail: "This chat's copy moved to other work meanwhile. Its files were left alone.",
    });
  }
  yield* must(["reset", "-q", "--hard", input.work], "Your version could not be put back.");
  yield* must(["clean", "-fdq"], "Files the AI added could not be removed.");
});

/** Whether the folder holds something other than the shared version it is fitted onto. */
export const addsToShared = Effect.fn("TeamShare.addsToShared")(function* (
  git: Git,
  input: { readonly folder: string; readonly base: string; readonly tree: string },
) {
  const { must } = steps(git, input.folder);
  const shared = yield* must(
    ["rev-parse", `${input.base}^{tree}`],
    "The shared version could not be read.",
  );
  return shared !== input.tree;
});

/** Whether the copy still holds the fitting onto `base`: waiting, or committed by the AI. */
export const holdsFit = Effect.fn("TeamShare.holdsFit")(function* (
  git: Git,
  input: { readonly folder: string; readonly base: string },
) {
  if ((yield* mergingWith(git, input.folder)) === input.base) return true;
  return yield* steps(git, input.folder).isAncestor(input.base, "HEAD");
});

/** The commit a waiting merge brings in; undefined when none is waiting. */
export const mergingWith = (git: Git, folder: string) =>
  steps(git, folder)
    .run(["rev-parse", "-q", "--verify", "MERGE_HEAD"])
    .pipe(Effect.map((result) => (result.exitCode === 0 ? result.stdout.trim() : undefined)));
