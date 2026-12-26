// oxlint-disable effecttsgo/node-builtin-import -- removes files of the temp copy.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { commitAll, git, writeFile } from "../testing/gitRepo.ts";
import { likelyDefault } from "./sharedBranch.ts";
import { makeHarness } from "./TeamShare.testkit.ts";

type Harness = Effect.Success<ReturnType<typeof makeHarness>>;

const clash = (h: Harness, his: Readonly<Record<string, string>> = {}) =>
  Effect.gen(function* () {
    writeFile(h.copy, "app.js", "mine\ntwo\nthree\nfour\nfive\n");
    h.yassinShares({ "app.js": "his\ntwo\nthree\nfour\nfive\n", ...his }, "Add sorting");
    yield* h.act("share");
  });
const everShared = (h: Harness, file: string) => {
  git(h.yassin, "fetch", "--quiet", "origin");
  return git(h.yassin, "log", "--full-history", "-m", "--format=%h", "origin/main", "--", file);
};
const remove = (h: Harness, file: string) => NodeFS.rmSync(NodePath.join(h.copy, file));

it.effect("a password file made while fitting is refused, then gone for good once deleted", () =>
  Effect.gen(function* () {
    const h = yield* makeHarness();
    yield* clash(h);
    yield* h.aiStarts;
    writeFile(h.copy, "app.js", "both\ntwo\nthree\nfour\nfive\n");
    writeFile(h.copy, ".env", "KEY=1\n");
    yield* h.aiEnds;
    assert.include(yield* h.refused("confirm"), ".env may hold passwords");
    remove(h, ".env");
    assert.deepEqual(yield* h.act("confirm"), { _tag: "Shared" });
    assert.equal(everShared(h, ".env"), "");
  }),
);

it.effect("a password file the AI saved and later deleted never reaches the project", () =>
  Effect.gen(function* () {
    const h = yield* makeHarness();
    writeFile(h.copy, ".env", "KEY=1\n");
    writeFile(h.copy, "pin.js", "pin\n");
    commitAll(h.copy, "oops");
    assert.include(yield* h.refused("share"), ".env may hold passwords");
    remove(h, ".env");
    commitAll(h.copy, "without it");
    assert.deepEqual(yield* h.act("share"), { _tag: "Shared" });
    assert.equal(h.shared("pin.js"), "pin");
    assert.equal(everShared(h, ".env"), "");
    assert.equal(h.mine("pin.js"), "pin\n");
    // The chat's copy is on the shared version, so its next share has nothing old in it.
    writeFile(h.copy, "next.js", "next\n");
    assert.deepEqual(yield* h.act("share"), { _tag: "Shared" });
    assert.equal(everShared(h, ".env"), "");
  }),
);

it.effect("the same when the AI saved it inside the combined version", () =>
  Effect.gen(function* () {
    const h = yield* makeHarness();
    yield* clash(h);
    yield* h.aiStarts;
    writeFile(h.copy, "app.js", "both\ntwo\nthree\nfour\nfive\n");
    writeFile(h.copy, ".env", "KEY=1\n");
    commitAll(h.copy, "combined");
    yield* h.aiEnds;
    assert.include(yield* h.refused("confirm"), ".env may hold passwords");
    remove(h, ".env");
    assert.deepEqual(yield* h.act("confirm"), { _tag: "Shared" });
    assert.equal(h.shared("app.js"), "both\ntwo\nthree\nfour\nfive");
    assert.equal(everShared(h, ".env"), "");
  }),
);

it.effect("a password file the project has already does not stop a combined version", () =>
  Effect.gen(function* () {
    const h = yield* makeHarness();
    yield* clash(h, { ".env": "SHARED=1\n" });
    yield* h.aiStarts;
    writeFile(h.copy, "app.js", "both\ntwo\nthree\nfour\nfive\n");
    yield* h.aiEnds;
    assert.deepEqual(yield* h.act("confirm"), { _tag: "Shared" });
  }),
);

it.effect("a file only a friend changed cannot disappear while fitting", () =>
  Effect.gen(function* () {
    const h = yield* makeHarness();
    h.yassinShares({ "config.js": "v1\n" }, "Add settings");
    writeFile(h.copy, "notes.js", "notes\n");
    yield* h.act("share");
    yield* h.aiStarts;
    yield* h.aiEnds;
    yield* h.act("confirm");

    git(h.yassin, "pull", "--quiet", "--ff-only", "origin", "main");
    yield* clash(h, { "config.js": "v2\n" });
    yield* h.aiStarts;
    writeFile(h.copy, "app.js", "both\ntwo\nthree\nfour\nfive\n");
    remove(h, "config.js");
    yield* h.aiEnds;
    assert.include(yield* h.refused("confirm"), "config.js is missing");
    // Changing it to fit is fine; only losing it is not.
    writeFile(h.copy, "config.js", "v2 with mine\n");
    assert.deepEqual(yield* h.act("confirm"), { _tag: "Shared" });
    assert.equal(h.shared("config.js"), "v2 with mine");
  }),
);

it.effect("a file this chat deleted itself may stay deleted, once the person agrees", () =>
  Effect.gen(function* () {
    const h = yield* makeHarness();
    remove(h, "app.js");
    writeFile(h.copy, "main.js", "moved\n");
    h.yassinShares({ "app.js": "his\ntwo\nthree\nfour\nfive\n" }, "Add sorting");
    yield* h.act("share");
    yield* h.aiStarts;
    writeFile(h.copy, "main.js", "moved, with his\n");
    NodeFS.rmSync(NodePath.join(h.copy, "app.js"), { force: true });
    yield* h.aiEnds;
    const look = yield* h.look();
    assert.deepEqual(look._tag === "QuickLook" ? look.replaced : null, ["app.js"]);
    assert.deepEqual(yield* h.act("confirm"), { _tag: "Shared" });
  }),
);

it.effect("Cancel also stops the helpers the AI started", () =>
  Effect.gen(function* () {
    const h = yield* makeHarness();
    yield* clash(h);
    yield* h.aiStarts;
    yield* h.act("stop");
    const stops = (yield* h.dispatched).filter((command) => command.type === "thread.stop");
    assert.equal(stops.length, 1);
  }),
);

it("finds the shared branch by its name when the folder was not cloned", () => {
  assert.equal(likelyDefault(["master", "t3/chat"]), "master");
  assert.equal(likelyDefault(["master", "main"]), "main");
  assert.equal(likelyDefault(["feature", "trunk"]), "trunk");
  assert.equal(likelyDefault(["production"]), "production");
  assert.equal(likelyDefault([]), "main");
});
