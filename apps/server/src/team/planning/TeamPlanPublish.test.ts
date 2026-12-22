// @effect-diagnostics nodeBuiltinImport:off - a Git hook that fails, made and removed synchronously.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";

import { git, initRepo, writeFile } from "../testing/gitRepo.ts";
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
