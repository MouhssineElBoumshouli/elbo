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
import {
  NOT_UPLOADED,
  secretsBeforeFirstVersion,
  secretsInVersions,
  secretsToCommit,
} from "./newSecrets.ts";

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
    assert.deepEqual(yield* secretsInVersions(git, folder, ["HEAD"]), []);
    writeFile(folder, ".env", "KEY=1\n");
    writeFile(folder, "app.js", `const key = "${KEY}";\n`);
    commitAll(folder, "Oops");
    NodeFS.rmSync(NodePath.join(folder, ".env"));
    writeFile(folder, "app.js", "const key = process.env.KEY;\n");
    commitAll(folder, "Taken out");
    assert.deepEqual(yield* secretsInVersions(git, folder, ["HEAD"]), [".env", "app.js"]);
  }).pipe(Effect.scoped, Effect.provide(layer)),
);

it.effect("before an upload, looks only at versions GitHub does not have", () =>
  Effect.gen(function* () {
    const { folder, git } = yield* project;
    writeFile(folder, "old.js", `const key = "${KEY}";\n`);
    commitAll(folder, "Uploaded long ago");
    assert.deepEqual(yield* secretsInVersions(git, folder, NOT_UPLOADED), ["old.js"]);
    runGit(folder, "update-ref", "refs/remotes/origin/main", "HEAD");
    assert.deepEqual(yield* secretsInVersions(git, folder, NOT_UPLOADED), []);
    writeFile(folder, ".env", "KEY=1\n");
    commitAll(folder, "Not uploaded yet");
    assert.deepEqual(yield* secretsInVersions(git, folder, NOT_UPLOADED), [".env"]);
  }).pipe(Effect.scoped, Effect.provide(layer)),
);

it.effect("before a commit, names new secrets in the files picked and no old ones", () =>
  Effect.gen(function* () {
    const { folder, git } = yield* project;
    writeFile(folder, ".env", "KEY=1\n");
    assert.deepEqual(yield* secretsToCommit(git, folder, undefined), [".env"]);
    commitAll(folder, "Saved long ago");
    writeFile(folder, ".env", "KEY=2\n");
    assert.deepEqual(yield* secretsToCommit(git, folder, undefined), []);
    writeFile(folder, "app.js", `const key = "${KEY}";\n`);
    writeFile(folder, "index.html", "<h1>New</h1>\n");
    assert.deepEqual(yield* secretsToCommit(git, folder, undefined), ["app.js"]);
    assert.deepEqual(yield* secretsToCommit(git, folder, ["index.html"]), []);
  }).pipe(Effect.scoped, Effect.provide(layer)),
);

const HEADER = ["-----BEGIN", "PRIVATE KEY-----"].join(" ");

it.effect.each([
  ["a private key", "server.pem", `${HEADER}\nMIIEvQ\n`, true],
  ["a private key in JSON", "login.json", `{"private_key":"${HEADER}\\nMIIEvQ"}\n`, true],
  ["a note that names a key's first line", "notes.md", `Look for \`${HEADER}\` in it.\n`, false],
  ["a version's id after task-", "log.txt", `task-${"a1".repeat(20)}\n`, false],
  ["an OpenRouter key", "a.js", `"${["sk", "or", "v1", "b".repeat(40)].join("-")}"\n`, true],
  ["a Groq key", "b.js", `"${["gsk", "c".repeat(50)].join("_")}"\n`, true],
  ["plain npm settings", ".npmrc", "legacy-peer-deps=true\n", false],
  ["an npm sign-in", ".npmrc", "//npm.example.com/:_authToken=abc123\n", true],
  ["an npm sign-in kept elsewhere", ".npmrc", "//npm.example.com/:_authToken=${TOKEN}\n", false],
  ["a package's own test key", "node_modules/x/test.pem", `${HEADER}\nMIIEvQ\n`, false],
] as const)("%s", ([, name, text, caught]) =>
  Effect.gen(function* () {
    const { folder, git } = yield* project;
    writeFile(folder, name, text);
    assert.deepEqual(yield* secretsBeforeFirstVersion(git, folder), caught ? [name] : []);
    commitAll(folder, "Saved");
    assert.deepEqual(yield* secretsInVersions(git, folder, ["HEAD"]), caught ? [name] : []);
  }).pipe(Effect.scoped, Effect.provide(layer)),
);
