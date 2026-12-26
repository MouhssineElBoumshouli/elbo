import * as NodeURL from "node:url";

import * as NodeServices from "@effect/platform-node/NodeServices";
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import type { TeamLogin } from "@t3tools/contracts/teamState";
import { assert, it } from "@effect/vitest";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";

import * as ServerConfig from "../../config.ts";
import { buildChatCopy, chatCopyPath, encodeChatCopy } from "../projects/chatCopies.ts";
import { git } from "../testing/gitRepo.ts";
import * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";
import * as VcsProcess from "../../vcs/VcsProcess.ts";
import { readChatCopies, saveChatCopyFile } from "./chatCopyFiles.ts";
import * as TeamStateRepo from "./TeamStateRepo.ts";

const GitLayer = GitVcsDriver.layer.pipe(
  Layer.provide(ServerConfig.layerTest(process.cwd(), { prefix: "t3-team-copies-" })),
  Layer.provideMerge(VcsProcess.layer),
  Layer.provideMerge(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer)),
);

const NOW = Date.parse("2026-12-21T12:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;
const syncInput = { message: "team state", author: { name: "Test", email: "t@example.com" } };

const copyOf = (copyId: string, sentAtMs: number) =>
  buildChatCopy({
    copyId,
    from: "sara" as TeamLogin,
    fromName: "Sara",
    to: "omar" as TeamLogin,
    title: "Fix login",
    sentAt: DateTime.formatIso(DateTime.makeUnsafe(sentAtMs)),
    messages: [{ role: "user", text: "The login button does nothing." }],
  });

it.layer(GitLayer)((it) => {
  it.effect("shares a copy with a teammate and drops the sender's expired ones", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const root = yield* fs.makeTempDirectoryScoped({ prefix: "t3-team-copies-" });
      const origin = path.join(root, "origin.git");
      git(root, "init", "--quiet", "--bare", "-b", "main", origin);
      const remoteUrl = NodeURL.pathToFileURL(origin).href;
      const sara = yield* TeamStateRepo.make({ directory: path.join(root, "sara.git"), remoteUrl });
      const omar = yield* TeamStateRepo.make({ directory: path.join(root, "omar.git"), remoteUrl });

      const oldPath = chatCopyPath("sara", "env-1", "old");
      yield* sara.saveMine("writers/sara/env-1.json", "{}\n");
      yield* sara.saveMine(oldPath, encodeChatCopy(copyOf("old", NOW - 20 * DAY)));
      yield* sara.sync({ ...syncInput, create: true });

      const fresh = copyOf("fresh", NOW - DAY);
      yield* saveChatCopyFile(sara, { environmentId: "env-1", copy: fresh, nowMs: NOW });
      assert.isFalse((yield* sara.read).files.has(oldPath));
      yield* sara.sync(syncInput);

      yield* omar.fetch({});
      assert.deepStrictEqual(yield* readChatCopies(omar, NOW), [fresh]);
      // Gone from the shared tree, not only hidden by its age.
      assert.isFalse((yield* omar.read).files.has(oldPath));
    }),
  );
});
