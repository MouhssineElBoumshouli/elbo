// oxlint-disable effecttsgo/node-builtin-import -- a real Git folder.
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";

import * as ServerConfig from "../../config.ts";
import * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";
import { commitAll, git as runGit, writeFile } from "../testing/gitRepo.ts";
import { secretsBeforeFirstVersion, secretsInAllVersions } from "./newSecrets.ts";

// Put together here, so this file holds no key itself.
const KEY = ["sk", "ant", "a".repeat(30)].join("-");

const layer = GitVcsDriver.layer.pipe(
  Layer.provideMerge(ServerConfig.layerTest(process.cwd(), { prefix: "t3-new-secrets-" })),
  Layer.provideMerge(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer)),
);

const project = Effect.gen(function* () {
  const folder = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "new-secrets-"));
  yield* Effect.addFinalizer(() =>
    Effect.sync(() => NodeFS.rmSync(folder, { recursive: true, force: true })),
  );
  runGit(folder, "init", "--quiet", "-b", "main");
  writeFile(folder, "index.html", "<h1>Shop</h1>\n");
  return { folder, git: yield* GitVcsDriver.GitVcsDriver };
});

it.effect("names password files and typed keys before a project's first version", () =>
  Effect.gen(function* () {
    const { folder, git } = yield* project;
    assert.deepEqual(yield* secretsBeforeFirstVersion(git, folder), []);
    writeFile(folder, ".env", "KEY=1\n");
    writeFile(folder, "app.js", `const key = "${KEY}";\n`);
    assert.deepEqual(yield* secretsBeforeFirstVersion(git, folder), [".env", "app.js"]);
    writeFile(folder, ".gitignore", ".env\napp.js\n");
    assert.deepEqual(yield* secretsBeforeFirstVersion(git, folder), []);
  }).pipe(Effect.scoped, Effect.provide(layer)),
);

it.effect("finds a password file or key an older version still holds", () =>
  Effect.gen(function* () {
    const { folder, git } = yield* project;
    commitAll(folder, "First");
    assert.deepEqual(yield* secretsInAllVersions(git, folder), []);
    writeFile(folder, ".env", "KEY=1\n");
    writeFile(folder, "app.js", `const key = "${KEY}";\n`);
    commitAll(folder, "Oops");
    NodeFS.rmSync(NodePath.join(folder, ".env"));
    writeFile(folder, "app.js", "const key = process.env.KEY;\n");
    commitAll(folder, "Taken out");
    assert.deepEqual(yield* secretsInAllVersions(git, folder), [".env", "app.js"]);
  }).pipe(Effect.scoped, Effect.provide(layer)),
);
