// oxlint-disable effecttsgo/node-builtin-import -- temp repositories, made and removed synchronously.
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

import { CheckpointRef } from "@t3tools/contracts/baseSchemas";
import { afterEach, assert, beforeEach, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as CheckpointStore from "../../checkpointing/CheckpointStore.ts";
import * as VcsDriverRegistry from "../../vcs/VcsDriverRegistry.ts";
import { commitAll, git, initRepo } from "../testing/gitRepo.ts";
import { TestTeamGitLayer } from "../testing/teamState.ts";

const TestLayer = CheckpointStore.layer.pipe(
  Layer.provide(VcsDriverRegistry.layer),
  Layer.provideMerge(TestTeamGitLayer),
);
const point = (name: string) => CheckpointRef.make(`refs/t3/checkpoints/test/${name}`);

let root = "";
/** A project below the repository's root, like Elbo's own folder for chats without a project. */
let folder = "";
beforeEach(() => {
  root = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "t3-keep-files-"));
  initRepo(root, {
    "top.txt": "top\n",
    "my project/app.js": "app\n",
    "my project/gone.js": "gone\n",
    "my project/run.sh": "run\n",
    "my project/tool.sh": "tool\n",
    "my project/page": "page\n",
  });
  // The test setup turns this off for every repository.
  const [key] = Object.entries(process.env).find(([, value]) => value === "core.filemode") ?? [];
  if (key !== undefined) vi.stubEnv(key.replace("KEY", "VALUE"), "true");
  folder = NodePath.join(root, "my project");
});
afterEach(() => {
  vi.unstubAllEnvs();
  NodeFS.rmSync(root, { recursive: true, force: true });
});

const at = (file: string) => NodePath.join(folder, file);
const write = (file: string, contents: string) => {
  NodeFS.mkdirSync(NodePath.dirname(at(file)), { recursive: true });
  NodeFS.writeFileSync(at(file), contents);
};
const read = (file: string) =>
  NodeFS.existsSync(at(file)) ? NodeFS.readFileSync(at(file), "utf8") : null;
const runs = (file: string) => (NodeFS.statSync(at(file)).mode & 0o100) !== 0;
const save = (name: string) =>
  Effect.gen(function* () {
    const points = yield* CheckpointStore.CheckpointStore;
    yield* points.captureCheckpoint({ cwd: folder, checkpointRef: point(name) });
  });
/** One message was undone earlier and its files kept, then `undone` is undone. */
const goBackTo = Effect.fnUntraced(function* (target: string) {
  const points = yield* CheckpointStore.CheckpointStore;
  yield* save("now");
  const left = yield* points.keepFiles({
    cwd: folder,
    target: point(target),
    now: point("now"),
    into: point("with-kept"),
    kept: [{ from: [point("1")], to: [point("lost"), point("2")] }],
    undone: [
      { from: [point("0")], to: [point("1")] },
      { from: [point("2")], to: [point("3")] },
    ],
  });
  yield* points.restoreCheckpoint({ cwd: folder, checkpointRef: point("with-kept") });
  return left;
});
const goBack = goBackTo("0");

describe("keepFiles", () => {
  it.effect("goes back except for what was kept, whatever kind of change it was", () =>
    Effect.gen(function* () {
      yield* save("0");
      write("first.js", "1");
      write("app.js", "1");
      NodeFS.chmodSync(at("run.sh"), 0o755);
      yield* save("1");
      write("kept/deep é.js", "2");
      NodeFS.rmSync(at("gone.js"));
      NodeFS.chmodSync(at("tool.sh"), 0o755);
      NodeFS.rmSync(at("page"));
      write("page/index.js", "2");
      yield* save("2");
      write("third.js", "3");
      yield* save("3");
      write("by hand.txt", "after");

      assert.deepEqual(yield* goBack, []);
      assert.deepEqual(["first.js", "app.js", "third.js", "by hand.txt", "gone.js"].map(read), [
        null,
        "app\n",
        null,
        null,
        null,
      ]);
      assert.deepEqual(["kept/deep é.js", "page/index.js"].map(read), ["2", "2"]);
      assert.deepEqual(["run.sh", "tool.sh"].map(runs), [false, true]);
      assert.equal(NodeFS.readFileSync(NodePath.join(root, "top.txt"), "utf8"), "top\n");
      assert.equal(git(root, "diff", "--cached", "--name-only"), "");
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect("keeps the newest version of a file both kinds of message changed, and names it", () =>
    Effect.gen(function* () {
      yield* save("0");
      write("app.js", "1");
      yield* save("1");
      write("app.js", "2");
      yield* save("2");
      write("app.js", "3");
      yield* save("3");

      assert.deepEqual(yield* goBack, ["app.js"]);
      assert.equal(read("app.js"), "3");
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect("brings back a kept file that an undone message deleted", () =>
    Effect.gen(function* () {
      yield* save("0");
      yield* save("1");
      for (const file of ["new.js", "app.js", "by hand.js"]) write(file, "2");
      yield* save("2");
      for (const file of ["new.js", "app.js"]) NodeFS.rmSync(at(file));
      yield* save("3");
      NodeFS.rmSync(at("by hand.js"));

      assert.deepEqual(yield* goBack, []);
      assert.deepEqual(["new.js", "app.js", "by hand.js"].map(read), ["2", "2", null]);
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect("gives a file its place back before a kept file that is gone", () =>
    Effect.gen(function* () {
      yield* save("before");
      NodeFS.rmSync(at("page"));
      yield* save("0");
      yield* save("1");
      write("page/index.js", "2");
      yield* save("2");
      NodeFS.rmSync(at("page"), { recursive: true });
      yield* save("3");
      write("page", "page\n");

      assert.deepEqual(yield* goBackTo("before"), []);
      assert.equal(read("page"), "page\n");
    }).pipe(Effect.provide(TestLayer)),
  );

  it.effect("does the same inside a submodule", () =>
    Effect.gen(function* () {
      const library = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "t3-keep-library-"));
      initRepo(library, { "lib.js": "lib\n" });
      git(folder, "-c", "protocol.file.allow=always", "submodule", "add", "-q", library, "lib");
      NodeFS.rmSync(library, { recursive: true, force: true });
      commitAll(root, "Use the library");
      yield* save("0");
      write("lib/lib.js", "1");
      yield* save("1");
      write("lib/kept.js", "2");
      yield* save("2");
      write("lib/both.js", "3");
      yield* save("3");

      assert.deepEqual(yield* goBack, []);
      assert.deepEqual(["lib/lib.js", "lib/kept.js", "lib/both.js"].map(read), [
        "lib\n",
        "2",
        null,
      ]);
    }).pipe(Effect.provide(TestLayer)),
  );
});
