// oxlint-disable effecttsgo/node-builtin-import -- temp repositories, made and removed synchronously.
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

import { CheckpointRef } from "@t3tools/contracts/baseSchemas";
import { afterEach, assert, beforeEach, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as CheckpointStore from "../../checkpointing/CheckpointStore.ts";
import * as VcsDriverRegistry from "../../vcs/VcsDriverRegistry.ts";
import { commitAll, git, initRepo } from "../testing/gitRepo.ts";
import { TestTeamGitLayer } from "../testing/teamState.ts";
import type { FolderActivity } from "./ownFiles.ts";

const TestLayer = CheckpointStore.layer.pipe(
  Layer.provide(VcsDriverRegistry.layer),
  Layer.provideMerge(TestTeamGitLayer),
);
const BEFORE = CheckpointRef.make("refs/t3/checkpoints/test/1");
const AFTER = CheckpointRef.make("refs/t3/checkpoints/test/2");
const ALONE: FolderActivity = { mine: [], others: [], othersWorked: false };

let root = "";
/** A project below the repository's root, like Elbo's own folder for chats without a project. */
let folder = "";
beforeEach(() => {
  root = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "t3-undo-own-"));
  initRepo(root, {
    "top.txt": "top\n",
    "my project/app.js": "app\n",
    "my project/gone.js": "gone\n",
  });
  folder = NodePath.join(root, "my project");
});
afterEach(() => NodeFS.rmSync(root, { recursive: true, force: true }));

const write = (file: string, contents: string) => {
  NodeFS.mkdirSync(NodePath.dirname(NodePath.join(folder, file)), { recursive: true });
  NodeFS.writeFileSync(NodePath.join(folder, file), contents);
};
const read = (file: string) => NodeFS.readFileSync(NodePath.join(folder, file), "utf8");
const exists = (file: string) => NodeFS.existsSync(NodePath.join(folder, file));
const save = (checkpointRef: CheckpointRef) =>
  Effect.gen(function* () {
    const points = yield* CheckpointStore.CheckpointStore;
    yield* points.captureCheckpoint({ cwd: folder, checkpointRef });
  });
const undo = (
  activity: FolderActivity,
  after: CheckpointRef | null = AFTER,
  endedAt = Infinity,
  gaps: ReadonlyArray<{ readonly ended: CheckpointRef; readonly sent: CheckpointRef }> = [],
) =>
  Effect.gen(function* () {
    const points = yield* CheckpointStore.CheckpointStore;
    return yield* points.undoOwnFiles({
      cwd: folder,
      before: BEFORE,
      after,
      gaps,
      endedAt,
      activity,
    });
  });

describe("undoOwnFiles", () => {
  it.effect("puts back edited, deleted and never-saved files, and removes new ones", () =>
    Effect.gen(function* () {
      write("draft [1].txt", "draft\n");
      yield* save(BEFORE);
      write("app.js", "changed\n");
      write("draft [1].txt", "changed\n");
      write("new/deep/page.js", "new\n");
      NodeFS.rmSync(NodePath.join(folder, "gone.js"));
      yield* save(AFTER);
      const status = git(root, "diff", "--cached", "--name-only");

      assert.deepEqual(yield* undo(ALONE), []);
      assert.equal(read("app.js"), "app\n");
      assert.equal(read("gone.js"), "gone\n");
      assert.equal(read("draft [1].txt"), "draft\n");
      assert.isFalse(exists("new"));
      assert.equal(git(root, "diff", "--cached", "--name-only"), status);
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect("keeps a file changed afterwards, and everything this chat did not touch", () =>
    Effect.gen(function* () {
      yield* save(BEFORE);
      write("app.js", "by the chat\n");
      write("mine.js", "by the chat\n");
      yield* save(AFTER);
      write("app.js", "by the chat, then by me\n");
      write("later.js", "by another chat\n");

      assert.deepEqual(yield* undo(ALONE), ["app.js"]);
      assert.equal(read("app.js"), "by the chat, then by me\n");
      assert.equal(read("later.js"), "by another chat\n");
      assert.isFalse(exists("mine.js"));
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect("keeps what changed between two undone messages, and names what they changed too", () =>
    Effect.gen(function* () {
      const ended = CheckpointRef.make("refs/t3/checkpoints/test/first-ended");
      const sent = CheckpointRef.make("refs/t3/checkpoints/test/second-sent");
      yield* save(BEFORE);
      write("app.js", "by the chat\n");
      yield* save(ended);
      write("notes.txt", "mine\n");
      write("both.txt", "mine\n");
      NodeFS.rmSync(NodePath.join(folder, "gone.js"));
      yield* save(sent);
      write("both.txt", "mine, then the chat's\n");
      write("page.js", "by the chat\n");
      yield* save(AFTER);

      assert.deepEqual(yield* undo(ALONE, AFTER, Infinity, [{ ended, sent }]), ["both.txt"]);
      assert.equal(read("notes.txt"), "mine\n");
      assert.equal(read("both.txt"), "mine, then the chat's\n");
      assert.isFalse(exists("gone.js"));
      assert.equal(read("app.js"), "app\n");
      assert.isFalse(exists("page.js"));
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect("keeps another chat's work from the same time", () =>
    Effect.gen(function* () {
      yield* save(BEFORE);
      write("app.js", "by the chat\n");
      write("theirs.js", "by another chat\n");
      yield* save(AFTER);
      const left = yield* undo({ mine: ["app.js"], others: ["theirs.js"], othersWorked: true });
      assert.deepEqual(left, []);
      assert.equal(read("app.js"), "app\n");
      assert.equal(read("theirs.js"), "by another chat\n");
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect("keeps what a pull brought in while the message ran", () =>
    Effect.gen(function* () {
      git(root, "switch", "--quiet", "-c", "friend");
      write("friend.js", "from a friend\n");
      // A commit made after the message started counts as the message's own.
      commitAll(root, "friend", "2026-01-01T00:00:00Z");
      git(root, "switch", "--quiet", "main");
      yield* save(BEFORE);
      git(root, "merge", "--quiet", "--ff-only", "friend");
      write("app.js", "by the chat\n");
      yield* save(AFTER);
      yield* undo(ALONE);
      assert.equal(read("app.js"), "app\n");
      assert.equal(read("friend.js"), "from a friend\n");
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect("without a saved end, undoes only the files this chat named", () =>
    Effect.gen(function* () {
      yield* save(BEFORE);
      write("app.js", "by the chat\n");
      write("unknown.js", "?\n");
      assert.deepEqual(yield* undo({ ...ALONE, mine: ["app.js"] }, null), []);
      assert.equal(read("app.js"), "app\n");
      assert.isTrue(exists("unknown.js"));
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect("puts a file and a folder back that had taken each other's place", () =>
    Effect.gen(function* () {
      write("lib/nested.js", "nested\n");
      yield* save(BEFORE);
      NodeFS.rmSync(NodePath.join(folder, "app.js"));
      write("app.js/child.js", "child\n");
      NodeFS.rmSync(NodePath.join(folder, "lib"), { recursive: true });
      write("lib", "now a file\n");
      yield* save(AFTER);

      assert.deepEqual(yield* undo(ALONE), []);
      assert.equal(read("app.js"), "app\n");
      assert.equal(read("lib/nested.js"), "nested\n");
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect("never removes later work that stands where a file has to come back", () =>
    Effect.gen(function* () {
      write("lib/nested.js", "nested\n");
      yield* save(BEFORE);
      NodeFS.rmSync(NodePath.join(folder, "app.js"));
      write("app.js/child.js", "child\n");
      NodeFS.rmSync(NodePath.join(folder, "lib"), { recursive: true });
      write("lib", "now a file\n");
      NodeFS.rmSync(NodePath.join(folder, "gone.js"));
      yield* save(AFTER);
      write("app.js/user-work.txt", "by me\n");
      write("lib", "edited by me\n");
      write("gone.js/notes.md", "by me\n");

      assert.sameMembers([...(yield* undo(ALONE))], ["app.js", "lib", "lib/nested.js", "gone.js"]);
      assert.equal(read("app.js/user-work.txt"), "by me\n");
      assert.equal(read("lib"), "edited by me\n");
      assert.equal(read("gone.js/notes.md"), "by me\n");
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect("never follows a link that replaced a file or its folder", () =>
    Effect.gen(function* () {
      write("lib/nested.js", "nested\n");
      write("elsewhere/nested.js", "elsewhere\n");
      yield* save(BEFORE);
      write("lib/nested.js", "changed\n");
      yield* save(AFTER);
      NodeFS.rmSync(NodePath.join(folder, "lib"), { recursive: true });
      write("elsewhere/nested.js", "changed\n");
      NodeFS.symlinkSync("elsewhere", NodePath.join(folder, "lib"));

      assert.deepEqual(yield* undo(ALONE), ["lib/nested.js"]);
      assert.equal(read("elsewhere/nested.js"), "changed\n");
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect("without a saved end, keeps ignored files and files changed after it", () =>
    Effect.gen(function* () {
      write(".gitignore", ".env\n");
      write(".env", "KEY=mine\n");
      yield* save(BEFORE);
      write(".env", "KEY=changed\n");
      write("app.js", "by the chat, then by me\n");
      write("gone.js", "by the chat\n");
      const ended = 1_800_000_000;
      NodeFS.utimesSync(NodePath.join(folder, "gone.js"), ended, ended);
      NodeFS.utimesSync(NodePath.join(folder, "app.js"), ended + 60, ended + 60);

      const mine = [".env", "app.js", "gone.js"];
      const left = yield* undo({ ...ALONE, mine }, null, ended * 1000);
      assert.sameMembers([...left], [".env", "app.js"]);
      assert.equal(read(".env"), "KEY=changed\n");
      assert.equal(read("app.js"), "by the chat, then by me\n");
      assert.equal(read("gone.js"), "gone\n");
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect("puts back a file whose name starts with a colon", () =>
    Effect.gen(function* () {
      write(":odd.txt", "odd\n");
      yield* save(BEFORE);
      write(":odd.txt", "changed\n");
      yield* save(AFTER);
      assert.deepEqual(yield* undo(ALONE), []);
      assert.equal(read(":odd.txt"), "odd\n");
    }).pipe(Effect.provide(TestLayer)),
  );
});
