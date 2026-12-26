// oxlint-disable effecttsgo/node-builtin-import -- temp repositories, made and removed synchronously.
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

import { CheckpointRef } from "@t3tools/contracts/baseSchemas";
import { afterEach, assert, beforeEach, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as CheckpointStore from "../../checkpointing/CheckpointStore.ts";
import * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";
import * as VcsDriverRegistry from "../../vcs/VcsDriverRegistry.ts";
import { commitAll, git, initRepo, writeFile } from "../testing/gitRepo.ts";
import { makeTeamOrigin, TestTeamGitLayer, useTeamOrigin } from "../testing/teamState.ts";
import { prepareShare, publishShare, startFit, takeLatest, unsharedFiles } from "./shareGit.ts";

const TestLayer = CheckpointStore.layer.pipe(
  Layer.provide(VcsDriverRegistry.layer),
  Layer.provideMerge(TestTeamGitLayer),
);

const POINT = CheckpointRef.make("refs/t3/checkpoints/test/1");

let root = "";
let me = "";
let yassin = "";
beforeEach(() => {
  root = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "t3-follow-rewind-"));
  const url = makeTeamOrigin(root);
  me = NodePath.join(root, "me");
  yassin = NodePath.join(root, "yassin");
  NodeFS.mkdirSync(me);
  initRepo(me, { "app.js": "app\n" });
  useTeamOrigin(me, url);
  git(me, "push", "--quiet", "origin", "main");
  git(root, "clone", "--quiet", "-b", "main", url, yassin);
  git(me, "switch", "--quiet", "-c", "t3/chat");
});
afterEach(() => NodeFS.rmSync(root, { recursive: true, force: true }));

const yassinShares = (file: string) => {
  git(yassin, "pull", "--quiet", "--ff-only");
  writeFile(yassin, file, `${file} by Yassin\n`);
  commitAll(yassin, `Add ${file}`);
  git(yassin, "push", "--quiet", "origin", "main");
};
const files = () => NodeFS.readdirSync(me).filter((name) => name.endsWith(".js"));
const copy = () => ({ folder: me, branch: "main" });

describe("going back to an earlier message", () => {
  it.effect("never makes the next share delete what others shared", () =>
    Effect.gen(function* () {
      const driver = yield* GitVcsDriver.GitVcsDriver;
      const points = yield* CheckpointStore.CheckpointStore;
      yield* takeLatest(driver, copy());
      yield* points.captureCheckpoint({ cwd: me, checkpointRef: POINT });
      yassinShares("sort.js");
      yield* takeLatest(driver, copy());
      assert.deepEqual(files(), ["app.js", "sort.js"]);

      yield* points.restoreCheckpoint({ cwd: me, checkpointRef: POINT });
      assert.deepEqual(files(), ["app.js"]);
      assert.equal(yield* unsharedFiles(driver, copy()), 0);

      writeFile(me, "pin.js", "pin\n");
      const share = yield* prepareShare(driver, { ...copy(), message: "Share: pin" });
      assert.equal(share._tag, "Ready");
      if (share._tag !== "Ready") return;
      assert.isTrue(share.othersShared);
      yield* publishShare(driver, { ...copy(), share });
      git(yassin, "pull", "--quiet", "--ff-only");
      assert.isTrue(NodeFS.existsSync(NodePath.join(yassin, "sort.js")));
      assert.isTrue(NodeFS.existsSync(NodePath.join(yassin, "pin.js")));
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect("drops a combined version that was still waiting", () =>
    Effect.gen(function* () {
      const driver = yield* GitVcsDriver.GitVcsDriver;
      const points = yield* CheckpointStore.CheckpointStore;
      yield* takeLatest(driver, copy());
      yield* points.captureCheckpoint({ cwd: me, checkpointRef: POINT });
      writeFile(me, "app.js", "mine\n");
      yassinShares("sort.js");
      const share = yield* prepareShare(driver, { ...copy(), message: "Share: app" });
      if (share._tag !== "Ready") return assert.fail(share._tag);
      yield* startFit(driver, { folder: me, base: share.base, work: share.work, kind: "clean" });
      yield* points.restoreCheckpoint({ cwd: me, checkpointRef: POINT });
      assert.isFalse(NodeFS.existsSync(NodePath.join(me, ".git", "MERGE_HEAD")));
      assert.deepEqual(files(), ["app.js"]);
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect("back to a combined version that was shared since: nothing is left to share", () =>
    Effect.gen(function* () {
      const driver = yield* GitVcsDriver.GitVcsDriver;
      const points = yield* CheckpointStore.CheckpointStore;
      writeFile(me, "app.js", "mine\n");
      yassinShares("sort.js");
      const first = yield* prepareShare(driver, { ...copy(), message: "Share: app" });
      if (first._tag !== "Ready") return assert.fail(first._tag);
      yield* startFit(driver, { folder: me, base: first.base, work: first.work, kind: "clean" });
      yield* points.captureCheckpoint({ cwd: me, checkpointRef: POINT });
      commitAll(me, "Combine with the shared project");
      const share = yield* prepareShare(driver, { ...copy(), message: "Share: app" });
      if (share._tag !== "Ready") return assert.fail(share._tag);
      yield* publishShare(driver, { ...copy(), share });
      yassinShares("notes.js");
      yield* takeLatest(driver, copy());

      yield* points.restoreCheckpoint({ cwd: me, checkpointRef: POINT });
      assert.deepEqual(files(), ["app.js", "sort.js"]);
      assert.equal(yield* unsharedFiles(driver, copy()), 0);
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect("leaves the branch alone in a project nobody shares", () =>
    Effect.gen(function* () {
      const points = yield* CheckpointStore.CheckpointStore;
      yield* points.captureCheckpoint({ cwd: me, checkpointRef: POINT });
      writeFile(me, "app.js", "mine\n");
      commitAll(me, "mine");
      const head = git(me, "rev-parse", "HEAD");
      yield* points.restoreCheckpoint({ cwd: me, checkpointRef: POINT });
      assert.equal(git(me, "rev-parse", "HEAD"), head);
    }).pipe(Effect.provide(TestLayer)),
  );
});
