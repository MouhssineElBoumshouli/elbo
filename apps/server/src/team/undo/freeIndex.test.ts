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
import { git } from "../testing/gitRepo.ts";
import { TestTeamGitLayer } from "../testing/teamState.ts";

const TestLayer = CheckpointStore.layer.pipe(
  Layer.provide(VcsDriverRegistry.layer),
  Layer.provideMerge(TestTeamGitLayer),
);
const BEFORE = CheckpointRef.make("refs/t3/checkpoints/test/1");
const AFTER = CheckpointRef.make("refs/t3/checkpoints/test/2");

let root = "";
let folder = "";
/** Like Elbo's folder for chats without a project: one repository, never committed to. */
beforeEach(() => {
  root = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "t3-undo-lock-"));
  git(root, "init", "--quiet");
  folder = NodePath.join(root, "chat");
  NodeFS.mkdirSync(folder);
  NodeFS.writeFileSync(NodePath.join(folder, "kept.txt"), "before\n");
});
afterEach(() => NodeFS.rmSync(root, { recursive: true, force: true }));

const lockFile = () => NodePath.join(root, ".git", "index.lock");
const lockNow = () => NodeFS.writeFileSync(lockFile(), "");
const lockLongAgo = () => {
  lockNow();
  const longAgo = 1_700_000_000;
  NodeFS.utimesSync(lockFile(), longAgo, longAgo);
};
const read = (file: string) => NodeFS.readFileSync(NodePath.join(folder, file), "utf8");
const has = (file: string) => NodeFS.existsSync(NodePath.join(folder, file));

const oneMessage = Effect.gen(function* () {
  const points = yield* CheckpointStore.CheckpointStore;
  yield* points.captureCheckpoint({ cwd: folder, checkpointRef: BEFORE });
  NodeFS.writeFileSync(NodePath.join(folder, "kept.txt"), "after\n");
  NodeFS.writeFileSync(NodePath.join(folder, "hello.txt"), "hi");
  yield* points.captureCheckpoint({ cwd: folder, checkpointRef: AFTER });
  return points;
});
const ways = {
  "a chat's own folder": (points: CheckpointStore.CheckpointStore["Service"]) =>
    points.restoreCheckpoint({ cwd: folder, checkpointRef: BEFORE }).pipe(Effect.asVoid),
  "a shared folder": (points: CheckpointStore.CheckpointStore["Service"]) =>
    points
      .undoOwnFiles({
        cwd: folder,
        before: BEFORE,
        after: AFTER,
        gaps: [],
        endedAt: Infinity,
        activity: { mine: [], others: [], othersWorked: false },
      })
      .pipe(Effect.asVoid),
};

describe.each(Object.entries(ways))("undo in %s", (_name, undo) => {
  it.live("works past a lock that a killed Git left days ago, and leaves the lock", () =>
    Effect.gen(function* () {
      lockLongAgo();
      yield* undo(yield* oneMessage);
      assert.equal(read("kept.txt"), "before\n");
      assert.isFalse(has("hello.txt"));
      assert.isTrue(NodeFS.existsSync(lockFile()));
    }).pipe(Effect.provide(TestLayer)),
  );

  it.live("touches no file while another Git is at work", () =>
    Effect.gen(function* () {
      const points = yield* oneMessage;
      lockNow();
      const error = yield* Effect.flip(undo(points));
      assert.include(error.message, "index is locked");
      assert.equal(read("kept.txt"), "after\n");
      assert.isTrue(has("hello.txt"));
    }).pipe(Effect.provide(TestLayer)),
  );
});
