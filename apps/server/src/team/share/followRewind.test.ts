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
import { followRewind } from "./followRewind.ts";
import { prepareShare, publishShare, startFit, takeLatest, unsharedFiles } from "./shareGit.ts";

const TestLayer = CheckpointStore.layer.pipe(
  Layer.provide(VcsDriverRegistry.layer),
  Layer.provideMerge(TestTeamGitLayer),
);

const POINT = CheckpointRef.make("refs/t3/checkpoints/test/1");
const NOW = CheckpointRef.make("refs/t3/checkpoints/test/now");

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
/** Goes back as the app does: with the folder saved and probed first, so only what differs moves. */
const goBack = Effect.gen(function* () {
  const points = yield* CheckpointStore.CheckpointStore;
  yield* points.captureCheckpoint({ cwd: me, checkpointRef: NOW });
  const target = { cwd: me, checkpointRef: POINT };
  const prepared = yield* points.prepareRestore(target);
  assert.isDefined(prepared);
  yield* points.restoreCheckpoint({
    ...target,
    currentCheckpointRef: NOW,
    ...(prepared === undefined ? {} : { prepared }),
  });
});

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

      yield* goBack;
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
      yield* goBack;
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

      yield* goBack;
      assert.deepEqual(files(), ["app.js", "sort.js"]);
      const next = yield* prepareShare(driver, { ...copy(), message: "Share: app" });
      assert.equal(next._tag, "NothingToShare");
    }).pipe(Effect.provide(TestLayer)),
  );

  describe("with files an earlier undo kept", () => {
    const point = (name: string) => CheckpointRef.make(`refs/t3/checkpoints/test/${name}`);
    const save = (name: string) =>
      Effect.gen(function* () {
        const points = yield* CheckpointStore.CheckpointStore;
        yield* points.captureCheckpoint({ cwd: me, checkpointRef: point(name) });
      });
    const share = Effect.gen(function* () {
      const driver = yield* GitVcsDriver.GitVcsDriver;
      const ready = yield* prepareShare(driver, { ...copy(), message: "Share" });
      if (ready._tag !== "Ready") return assert.fail(ready._tag);
      return ready;
    });
    const publish = Effect.gen(function* () {
      const driver = yield* GitVcsDriver.GitVcsDriver;
      yield* publishShare(driver, { ...copy(), share: yield* share });
    });
    /** Undoes to the start: the first message, and one after what was kept. */
    const undoToStart = Effect.gen(function* () {
      const points = yield* CheckpointStore.CheckpointStore;
      yield* save("third");
      writeFile(me, "third.js", "3\n");
      yield* save("now");
      yield* points.keepFiles({
        cwd: me,
        target: point("0"),
        now: point("now"),
        into: POINT,
        kept: [{ from: [point("first")], to: [point("third")] }],
        undone: [
          { from: [point("0")], to: [point("first")] },
          { from: [point("third")], to: [point("now")] },
        ],
      });
      yield* goBack;
    });
    const start = Effect.gen(function* () {
      yield* takeLatest(yield* GitVcsDriver.GitVcsDriver, copy());
      yield* save("0");
      writeFile(me, "first.js", "1\n");
    });
    const sharedHas = (names: ReadonlyArray<string>) => {
      git(yassin, "pull", "--quiet", "--ff-only");
      for (const name of names) {
        assert.isTrue(NodeFS.existsSync(NodePath.join(yassin, name)), name);
      }
    };

    it.effect("never overwrites what others shared meanwhile, or changed again since", () =>
      Effect.gen(function* () {
        yield* start;
        yield* publish;
        yield* save("first");
        yassinShares("sort.js");
        yield* takeLatest(yield* GitVcsDriver.GitVcsDriver, copy());
        writeFile(me, "kept.js", "2\n");
        yield* undoToStart;
        assert.deepEqual(files(), ["app.js", "kept.js", "sort.js"]);
        git(yassin, "pull", "--quiet", "--ff-only");
        writeFile(yassin, "sort.js", "better\n");
        commitAll(yassin, "Sort better");
        git(yassin, "push", "--quiet", "origin", "main");
        const driver = yield* GitVcsDriver.GitVcsDriver;
        const next = yield* prepareShare(driver, { ...copy(), message: "Share" });
        assert.equal(next._tag, "Clash");
      }).pipe(Effect.provide(TestLayer)),
    );

    const deletions = [
      { how: "deleted it", commits: false, recorded: true },
      { how: "deleted it in a version of its own", commits: true, recorded: true },
      { how: "deleted it and left no saved point", commits: false, recorded: false },
    ];
    it.effect.each(deletions)("others keep what an undone message $how", ({ commits, recorded }) =>
      Effect.gen(function* () {
        const points = yield* CheckpointStore.CheckpointStore;
        yield* start;
        yield* publish;
        yield* save("first");
        yassinShares("sort.js");
        yield* takeLatest(yield* GitVcsDriver.GitVcsDriver, copy());
        writeFile(me, "kept.js", "2\n");
        yield* save("third");
        for (const name of ["first.js", "sort.js"]) NodeFS.rmSync(NodePath.join(me, name));
        if (commits) commitAll(me, "Remove two files");
        yield* save("now");
        yield* points.keepFiles({
          cwd: me,
          target: point("0"),
          now: point("now"),
          into: POINT,
          kept: recorded
            ? [{ from: [point("first")], to: [point("third")] }]
            : [{ from: [point("0")], to: [point("now")] }],
          undone: recorded
            ? [
                { from: [point("0")], to: [point("first")] },
                { from: [point("third")], to: [point("now")] },
              ]
            : [],
        });
        yield* goBack;
        writeFile(me, "pin.js", "pin\n");
        yield* publish;
        sharedHas(["sort.js", "kept.js", "pin.js"]);
      }).pipe(Effect.provide(TestLayer)),
    );

    it.effect("a combined version made meanwhile loses nothing", () =>
      Effect.gen(function* () {
        yield* start;
        yield* save("first");
        writeFile(me, "kept.js", "2\n");
        yassinShares("sort.js");
        const { base, work } = yield* share;
        yield* startFit(yield* GitVcsDriver.GitVcsDriver, {
          folder: me,
          base,
          work,
          kind: "clean",
        });
        commitAll(me, "Combine with the shared project");
        yield* publish;
        yield* undoToStart;
        assert.includeMembers(files(), ["app.js", "kept.js"]);
        assert.notInclude(files(), "first.js");
        writeFile(me, "pin.js", "pin\n");
        yield* publish;
        sharedHas(["sort.js", "kept.js", "pin.js"]);
      }).pipe(Effect.provide(TestLayer)),
    );
  });

  it.effect("others keep a file a message deleted in a version of its own", () =>
    Effect.gen(function* () {
      const driver = yield* GitVcsDriver.GitVcsDriver;
      const points = yield* CheckpointStore.CheckpointStore;
      yield* takeLatest(driver, copy());
      yield* points.captureCheckpoint({ cwd: me, checkpointRef: POINT });
      yassinShares("sort.js");
      yield* takeLatest(driver, copy());
      NodeFS.rmSync(NodePath.join(me, "sort.js"));
      commitAll(me, "Remove sort.js");

      yield* goBack;
      yield* takeLatest(driver, copy());
      assert.deepEqual(files(), ["app.js", "sort.js"]);
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect("a file others deleted meanwhile stays deleted for them", () =>
    Effect.gen(function* () {
      const driver = yield* GitVcsDriver.GitVcsDriver;
      const points = yield* CheckpointStore.CheckpointStore;
      yassinShares("old.js");
      yield* takeLatest(driver, copy());
      yield* points.captureCheckpoint({ cwd: me, checkpointRef: POINT });
      git(yassin, "rm", "--quiet", "old.js");
      commitAll(yassin, "Remove old.js");
      git(yassin, "push", "--quiet", "origin", "main");
      yield* takeLatest(driver, copy());

      yield* goBack;
      yield* takeLatest(driver, copy());
      assert.deepEqual(files(), ["app.js"]);
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect("goes back when the list of what others changed is too long to read", () =>
    Effect.gen(function* () {
      const driver = yield* GitVcsDriver.GitVcsDriver;
      const points = yield* CheckpointStore.CheckpointStore;
      yield* points.captureCheckpoint({ cwd: me, checkpointRef: POINT });
      const before = git(me, "rev-parse", "HEAD");
      yassinShares(`${"a".repeat(80)}.js`);
      yield* takeLatest(driver, copy());

      // As the app's own Git calls do: a long answer is cut short unless asked to fail.
      yield* followRewind(
        ({ outputMode, ...input }) => {
          if (!input.args.includes("diff-tree")) return driver.execute(input);
          const answer = driver.execute({ ...input, maxOutputBytes: 60 });
          if (outputMode === "error") return answer;
          return answer.pipe(Effect.orElseSucceed(() => ({ exitCode: 0, stdout: "" })));
        },
        { cwd: me, checkpoint: POINT },
      );
      assert.equal(git(me, "rev-parse", "HEAD"), before);
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect("others keep a file a message left out when it combined versions", () =>
    Effect.gen(function* () {
      const driver = yield* GitVcsDriver.GitVcsDriver;
      const points = yield* CheckpointStore.CheckpointStore;
      writeFile(me, "app.js", "mine\n");
      commitAll(me, "Mine");
      yield* points.captureCheckpoint({ cwd: me, checkpointRef: POINT });
      yassinShares("sort.js");
      const share = yield* prepareShare(driver, { ...copy(), message: "Share: app" });
      if (share._tag !== "Ready") return assert.fail(share._tag);
      git(me, "merge", "--quiet", "--strategy=ours", "-m", "Combine", share.base);

      yield* goBack;
      const next = yield* prepareShare(driver, { ...copy(), message: "Share: app" });
      if (next._tag !== "Ready") return assert.fail(next._tag);
      assert.isTrue(next.othersShared);
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect("goes back when others moved a submodule Git was told to ignore", () =>
    Effect.gen(function* () {
      const driver = yield* GitVcsDriver.GitVcsDriver;
      const points = yield* CheckpointStore.CheckpointStore;
      const pointTo = (folder: string, commit: string) => {
        NodeFS.mkdirSync(NodePath.join(folder, "lib"), { recursive: true });
        git(folder, "update-index", "--add", "--cacheinfo", `160000,${commit},lib`);
        git(folder, "commit", "--quiet", "-m", `lib at ${commit}`);
      };
      writeFile(
        me,
        ".gitmodules",
        '[submodule "lib"]\n\tpath = lib\n\turl = ./lib\n\tignore = all\n',
      );
      commitAll(me, "Add lib");
      pointTo(me, "1".repeat(40));
      git(me, "push", "--quiet", "origin", "HEAD:main");
      yield* takeLatest(driver, copy());
      yield* points.captureCheckpoint({ cwd: me, checkpointRef: POINT });
      const before = git(me, "rev-parse", "HEAD");
      git(yassin, "pull", "--quiet", "--ff-only");
      pointTo(yassin, "2".repeat(40));
      git(yassin, "push", "--quiet", "origin", "main");
      yield* takeLatest(driver, copy());
      assert.notEqual(git(me, "rev-parse", "HEAD"), before);

      yield* goBack;
      assert.equal(git(me, "rev-parse", "HEAD"), before);
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect("goes forward again when a failed undo is taken back", () =>
    Effect.gen(function* () {
      const points = yield* CheckpointStore.CheckpointStore;
      const start = git(me, "rev-parse", "HEAD");
      yassinShares("sort.js");
      yield* takeLatest(yield* GitVcsDriver.GitVcsDriver, copy());
      const newest = git(me, "rev-parse", "HEAD");
      yield* points.captureCheckpoint({ cwd: me, checkpointRef: POINT });
      git(me, "reset", "--quiet", "--mixed", start);

      yield* goBack;
      assert.equal(git(me, "rev-parse", "HEAD"), newest);
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect("leaves the branch alone in a project nobody shares", () =>
    Effect.gen(function* () {
      const points = yield* CheckpointStore.CheckpointStore;
      yield* points.captureCheckpoint({ cwd: me, checkpointRef: POINT });
      writeFile(me, "app.js", "mine\n");
      commitAll(me, "mine");
      const head = git(me, "rev-parse", "HEAD");
      yield* goBack;
      assert.equal(git(me, "rev-parse", "HEAD"), head);
    }).pipe(Effect.provide(TestLayer)),
  );
});
