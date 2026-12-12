import { assert, describe, it } from "@effect/vitest";

import * as NodeServices from "@effect/platform-node/NodeServices";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import { findRepoRoot } from "./TeamProjectFiles.ts";
import { unsafeTeamRoot, folderKey } from "./folders.ts";

describe("folderKey", () => {
  it("makes Windows spellings of one folder equal", () => {
    const keys = ["C:\\Code\\App", "c:/code/app", "c:\\code\\app\\", "C:/Code/App/"].map((folder) =>
      folderKey(folder, "win32"),
    );
    assert.deepEqual(new Set(keys).size, 1);
    assert.equal(folderKey("C:\\", "win32"), "c:\\");
    assert.notEqual(folderKey("C:\\code\\app", "win32"), folderKey("C:\\code\\app2", "win32"));
  });

  it("keeps case elsewhere, and drops only a trailing slash", () => {
    assert.equal(folderKey("/home/me/App/", "linux"), "/home/me/App");
    assert.notEqual(folderKey("/home/me/App", "linux"), folderKey("/home/me/app", "linux"));
    assert.equal(folderKey("/", "linux"), "/");
  });
});

it.effect("ignores a home repository while allowing a nested project repository", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const home = yield* fs.makeTempDirectoryScoped();
    const project = path.join(home, "project");
    yield* fs.makeDirectory(project);
    yield* fs.makeDirectory(path.join(home, ".git"));
    const find = findRepoRoot(project).pipe(Effect.provideService(HostProcess.HomeDirectory, home));
    assert.equal((yield* find)._tag, "None");
    assert.isTrue(yield* unsafeTeamRoot(path.parse(home).root));
    yield* fs.makeDirectory(path.join(project, ".git"));
    assert.equal((yield* find)._tag, "Some");
  }).pipe(Effect.provide(NodeServices.layer)),
);
