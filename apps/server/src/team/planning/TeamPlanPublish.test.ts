// oxlint-disable effecttsgo/node-builtin-import -- a Git hook that fails, made and removed synchronously.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";

import { commitAll, git, initRepo, writeFile } from "../testing/gitRepo.ts";
import { TestTeamGitLayer, makeTeamOrigin } from "../testing/teamState.ts";
import { make, TeamPlanPublish } from "./TeamPlanPublish.ts";

const layer = Layer.effect(TeamPlanPublish, make).pipe(
  Layer.provideMerge(TestTeamGitLayer),
  Layer.provideMerge(NodeServices.layer),
);

it.effect("a save Git refused is put back, so the next try sends every file", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const root = yield* fs.makeTempDirectoryScoped({ prefix: "t3-plan-publish-" });
    const origin = makeTeamOrigin(yield* fs.makeTempDirectoryScoped({ prefix: "t3-plan-origin-" }));
    initRepo(root, { ".team/rulebook.md": "old\n", "mine.txt": "mine\n" });
    git(root, "remote", "add", "origin", origin);
    const publish = yield* TeamPlanPublish;
    const paths = [".team/plan.md", ".team/rulebook.md"];
    const save = () => {
      writeFile(root, ".team/plan.md", "plan\n");
      writeFile(root, ".team/rulebook.md", "new\n");
    };
    const hook = NodePath.join(root, ".git", "hooks", "pre-commit");
    NodeFS.mkdirSync(NodePath.dirname(hook), { recursive: true });
    NodeFS.writeFileSync(hook, "#!/bin/sh\nexit 1\n", { mode: 0o755 });
    writeFile(root, "mine.txt", "still being written\n");

    save();
    const error = yield* Effect.flip(publish.publish(root, paths, "Plan"));
    assert.include(error.detail, "The plan was not shared");
    assert.equal(git(root, "status", "--porcelain").trim(), "M mine.txt");
    const files = paths.map((path) => ({ path, status: "changed" }));
    assert.deepEqual((yield* publish.check(root, files)).blocked, []);

    NodeFS.rmSync(hook);
    save();
    yield* publish.publish(root, paths, "Plan");
    assert.equal(git(root, "show", "origin/main:.team/plan.md"), "plan");
    assert.equal(git(root, "show", "origin/main:.team/rulebook.md"), "new");
  }).pipe(Effect.scoped, Effect.provide(layer)),
);

const PLAN = [".team/plan.md"];
const sharedFolder = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const dir = (prefix: string) => fs.makeTempDirectoryScoped({ prefix });
  const root = yield* dir("t3-plan-publish-");
  const origin = makeTeamOrigin(yield* dir("t3-plan-origin-"));
  initRepo(root, { "app.txt": "one\n", "mine.txt": "mine\n" });
  git(root, "remote", "add", "origin", origin);
  git(root, "push", "-q", "origin", "main");
  const teammate = NodePath.join(yield* dir("t3-plan-mate-"), "copy");
  git(root, "clone", "-q", origin, teammate);
  writeFile(teammate, "app.txt", "two\n");
  commitAll(teammate, "Teammate's share");
  git(teammate, "push", "-q", "origin", "HEAD:main");
  writeFile(root, ".team/plan.md", "plan\n");
  return { root, publish: yield* TeamPlanPublish };
});

it.effect("a plan reaches the team after a teammate shared", () =>
  Effect.gen(function* () {
    const { root, publish } = yield* sharedFolder;
    writeFile(root, "mine.txt", "still being written\n");
    yield* publish.publish(root, PLAN, "Plan");
    assert.equal(git(root, "show", "origin/main:.team/plan.md"), "plan");
    assert.equal(git(root, "show", "origin/main:app.txt"), "two");
    assert.equal(git(root, "status", "--porcelain").trim(), "M mine.txt");
  }).pipe(Effect.scoped, Effect.provide(layer)),
);

it.effect("a plan that could not be sent is not kept as saved, and own work stays", () =>
  Effect.gen(function* () {
    const { root, publish } = yield* sharedFolder;
    const before = git(root, "rev-parse", "HEAD");
    writeFile(root, "app.txt", "my own\n");
    const error = yield* Effect.flip(publish.publish(root, PLAN, "Plan"));
    assert.include(error.detail, "files you also changed");
    assert.equal(git(root, "rev-parse", "HEAD"), before);
    assert.equal(git(root, "status", "--porcelain").trim(), "M app.txt");
  }).pipe(Effect.scoped, Effect.provide(layer)),
);
