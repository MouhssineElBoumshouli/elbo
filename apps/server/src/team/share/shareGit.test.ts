// oxlint-disable effecttsgo/node-builtin-import -- reads test files synchronously.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import * as NodeServices from "@effect/platform-node/NodeServices";
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";

import * as ServerConfig from "../../config.ts";
import * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";
import * as VcsProcess from "../../vcs/VcsProcess.ts";
import { commitAll, git, initRepo, writeFile } from "../testing/gitRepo.ts";
import { type ReadyShare, prepareShare, publishShare, undoShare } from "./shareGit.ts";

const GitLayer = GitVcsDriver.layer.pipe(
  Layer.provide(ServerConfig.layerTest(process.cwd(), { prefix: "t3-team-share-" })),
  Layer.provideMerge(VcsProcess.layer),
  Layer.provideMerge(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer)),
);

const read = (root: string, file: string) => NodeFS.readFileSync(NodePath.join(root, file), "utf8");
const exists = (root: string, file: string) => NodeFS.existsSync(NodePath.join(root, file));

/** One shared project, and two people who each have a chat's copy of it. */
const twoPeople = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const root = yield* fs.makeTempDirectoryScoped({ prefix: "t3-team-share-" });
  const at = (name: string) => NodePath.join(root, name);
  NodeFS.mkdirSync(at("start"));
  initRepo(at("start"), { "app.js": "one\ntwo\nthree\nfour\nfive\n", "style.css": "body {}\n" });
  git(root, "clone", "--quiet", "--bare", "start", "shared.git");
  const person = (name: string) => {
    git(root, "clone", "--quiet", "shared.git", name);
    git(at(name), "config", "user.name", name);
    git(at(name), "config", "user.email", `${name}@example.com`);
    git(at(name), "switch", "--quiet", "-c", `chat-${name}`);
    return at(name);
  };
  const shared = at("shared.git");
  return {
    me: person("me"),
    yassin: person("yassin"),
    shared,
    sharedFile: (file: string) => git(shared, "show", `main:${file}`),
    sharedTip: () => git(shared, "rev-parse", "main"),
  };
});

const prepare = (folder: string, message = "Share: a change") =>
  Effect.gen(function* () {
    return yield* prepareShare(yield* GitVcsDriver.GitVcsDriver, {
      folder,
      branch: "main",
      message,
    });
  });

const ready = (folder: string) =>
  Effect.gen(function* () {
    const share = yield* prepare(folder);
    assert.equal(share._tag, "Ready");
    return share as ReadyShare;
  });

const publish = (folder: string, share: ReadyShare) =>
  Effect.gen(function* () {
    return yield* publishShare(yield* GitVcsDriver.GitVcsDriver, { folder, branch: "main", share });
  });

const share = (folder: string) =>
  Effect.gen(function* () {
    const prepared = yield* ready(folder);
    assert.equal((yield* publish(folder, prepared))._tag, "Pushed");
    return prepared;
  });

const undo = (folder: string, commit: string) =>
  Effect.gen(function* () {
    return yield* undoShare(yield* GitVcsDriver.GitVcsDriver, {
      folder,
      branch: "main",
      commit,
      message: "Undo: a change",
    });
  });

describe("shareGit", () => {
  it.layer(GitLayer)((it) => {
    it.effect("puts unsaved work and new files into the project; nothing left to share after", () =>
      Effect.gen(function* () {
        const { me, sharedFile } = yield* twoPeople;
        writeFile(me, "app.js", "ONE\ntwo\nthree\nfour\nfive\n");
        writeFile(me, "pin.js", "pin\n");
        const done = yield* share(me);
        assert.isFalse(done.othersShared);
        assert.equal(sharedFile("app.js"), "ONE\ntwo\nthree\nfour\nfive");
        assert.equal(sharedFile("pin.js"), "pin");
        assert.equal(git(me, "status", "--porcelain"), "");
        assert.equal((yield* prepare(me))._tag, "NothingToShare");
      }),
    );

    it.effect("keeps both people's changes, and brings the friend's into this copy", () =>
      Effect.gen(function* () {
        const { me, yassin, sharedFile } = yield* twoPeople;
        writeFile(me, "app.js", "ONE\ntwo\nthree\nfour\nfive\n");
        writeFile(yassin, "app.js", "one\ntwo\nthree\nfour\nFIVE\n");
        yield* share(yassin);
        const mine = yield* share(me);
        assert.isTrue(mine.othersShared);
        assert.equal(sharedFile("app.js"), "ONE\ntwo\nthree\nfour\nFIVE");
        assert.equal(read(me, "app.js"), "ONE\ntwo\nthree\nfour\nFIVE\n");
      }),
    );

    it.effect("a clash shares nothing and leaves this copy without markers", () =>
      Effect.gen(function* () {
        const { me, yassin, sharedFile } = yield* twoPeople;
        writeFile(me, "app.js", "mine\ntwo\nthree\nfour\nfive\n");
        writeFile(yassin, "app.js", "theirs\ntwo\nthree\nfour\nfive\n");
        yield* share(yassin);
        const prepared = yield* prepare(me);
        assert.equal(prepared._tag, "Clash");
        if (prepared._tag === "Clash") assert.deepEqual(prepared.files, ["app.js"]);
        assert.equal(sharedFile("app.js"), "theirs\ntwo\nthree\nfour\nfive");
        assert.equal(read(me, "app.js"), "mine\ntwo\nthree\nfour\nfive\n");
      }),
    );

    it.effect("two shares at the same moment: the second starts over and loses nothing", () =>
      Effect.gen(function* () {
        const { me, yassin, sharedFile } = yield* twoPeople;
        writeFile(me, "style.css", "body { color: red }\n");
        writeFile(yassin, "app.js", "ONE\ntwo\nthree\nfour\nfive\n");
        const mine = yield* ready(me);
        yield* share(yassin);
        assert.equal((yield* publish(me, mine))._tag, "Moved");
        yield* share(me);
        assert.equal(sharedFile("style.css"), "body { color: red }");
        assert.equal(sharedFile("app.js"), "ONE\ntwo\nthree\nfour\nfive");
      }),
    );

    it.effect("a share that was sent but never finished here is not sent twice", () =>
      Effect.gen(function* () {
        const { me, sharedTip } = yield* twoPeople;
        writeFile(me, "pin.js", "pin\n");
        const prepared = yield* ready(me);
        git(me, "push", "--quiet", "origin", `${prepared.commit}:refs/heads/main`);
        assert.equal((yield* prepare(me))._tag, "NothingToShare");
        assert.equal(sharedTip(), prepared.commit);
      }),
    );

    it.effect("undo takes it out for everyone but keeps it here, ready to share again", () =>
      Effect.gen(function* () {
        const { me, shared, sharedFile } = yield* twoPeople;
        writeFile(me, "app.js", "ONE\ntwo\nthree\nfour\nfive\n");
        writeFile(me, "pin.js", "pin\n");
        const done = yield* share(me);
        assert.equal((yield* undo(me, done.commit))._tag, "Undone");
        assert.equal(sharedFile("app.js"), "one\ntwo\nthree\nfour\nfive");
        assert.notInclude(git(shared, "ls-tree", "--name-only", "main"), "pin.js");
        assert.equal(read(me, "app.js"), "ONE\ntwo\nthree\nfour\nfive\n");
        assert.isTrue(exists(me, "pin.js"));
        yield* share(me);
        assert.equal(sharedFile("app.js"), "ONE\ntwo\nthree\nfour\nfive");
        assert.equal(sharedFile("pin.js"), "pin");
      }),
    );

    it.effect("undo keeps work done in the chat after the share", () =>
      Effect.gen(function* () {
        const { me, sharedFile } = yield* twoPeople;
        writeFile(me, "pin.js", "pin\n");
        const done = yield* share(me);
        writeFile(me, "later.js", "later\n");
        commitAll(me, "later work");
        writeFile(me, "style.css", "body { color: red }\n");
        assert.equal((yield* undo(me, done.commit))._tag, "Undone");
        assert.equal(read(me, "later.js"), "later\n");
        assert.equal(read(me, "style.css"), "body { color: red }\n");
        assert.equal(sharedFile("style.css"), "body {}");
      }),
    );

    it.effect("undo refuses once someone else shared on top", () =>
      Effect.gen(function* () {
        const { me, yassin, sharedTip } = yield* twoPeople;
        writeFile(me, "pin.js", "pin\n");
        const done = yield* share(me);
        writeFile(yassin, "style.css", "body { color: red }\n");
        yield* share(yassin);
        const tip = sharedTip();
        assert.equal((yield* undo(me, done.commit))._tag, "OthersSharedSince");
        assert.equal(sharedTip(), tip);
      }),
    );

    it.effect("never sends a key typed inside an ordinary file, but leaves old ones alone", () =>
      Effect.gen(function* () {
        const { me, yassin } = yield* twoPeople;
        // Put together here, so no scanner takes this test for a leak.
        const key = ["ghp", "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8"].join("_");
        writeFile(me, "app.js", `const token = "${key}";\n`);
        assert.deepEqual(yield* prepare(me), { _tag: "Secrets", files: ["app.js"] });
        writeFile(me, "app.js", "const token = process.env.TOKEN;\n");
        assert.equal((yield* prepare(me))._tag, "Ready");

        // A key that is in the project already, brought by someone else, is not this chat's.
        writeFile(yassin, "old.js", `const token = "${key}";\n`);
        commitAll(yassin, "old key");
        git(yassin, "push", "--quiet", "origin", "HEAD:main");
        git(me, "fetch", "--quiet", "origin");
        writeFile(me, "style.css", "body { color: green }\n");
        assert.notEqual((yield* prepare(me))._tag, "Secrets");
      }),
    );

    it.effect("never sends a password file, saved or not", () =>
      Effect.gen(function* () {
        const { me, yassin, sharedTip } = yield* twoPeople;
        const tip = sharedTip();
        writeFile(me, ".env", "KEY=1\n");
        const unsaved = yield* prepare(me);
        assert.deepEqual(unsaved, { _tag: "Secrets", files: [".env"] });
        git(me, "add", ".env");
        const staged = yield* prepare(me);
        assert.deepEqual(staged, { _tag: "Secrets", files: [".env"] });
        writeFile(yassin, "keys/server.pem", "x\n");
        commitAll(yassin, "keys");
        const saved = yield* prepare(yassin);
        assert.deepEqual(saved, { _tag: "Secrets", files: ["keys/server.pem"] });
        assert.equal(sharedTip(), tip);
      }),
    );
  });
});
