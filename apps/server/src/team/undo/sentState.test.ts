// oxlint-disable effecttsgo/node-builtin-import -- temp repositories, made and removed synchronously.
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import { afterEach, assert, beforeEach, it } from "@effect/vitest";
import {
  CheckpointScopeId,
  NodeId,
  ProjectId,
  ProviderThreadId,
  RunId,
  ThreadId,
} from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2CheckpointScope } from "@t3tools/contracts/orchestrationV2";
import * as IdAllocator from "@t3tools/provider-core/server/IdAllocator";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as CheckpointStore from "../../checkpointing/CheckpointStore.ts";
import * as CheckpointService from "../../orchestration-v2/CheckpointService.ts";
import * as VcsDriverRegistry from "../../vcs/VcsDriverRegistry.ts";
import * as WorkspaceFolders from "../../workspace/WorkspaceFolders.ts";
import { initRepo } from "../testing/gitRepo.ts";
import { TestTeamGitLayer } from "../testing/teamState.ts";

const TestLayer = CheckpointService.layer.pipe(
  Layer.provide(CheckpointStore.layer.pipe(Layer.provide(VcsDriverRegistry.layer))),
  Layer.provide(IdAllocator.layer),
  Layer.provide(NodeCrypto.layer),
  Layer.provide(
    Layer.mock(WorkspaceFolders.WorkspaceFolders)({
      forThread: () => Effect.succeed({ folders: [], extraRoots: [] }),
      submodules: () => Effect.succeed([]),
    }),
  ),
  Layer.provideMerge(TestTeamGitLayer),
);

let folder = "";
beforeEach(() => {
  folder = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "t3-undo-sent-"));
  initRepo(folder, { "app.js": "app\n" });
});
afterEach(() => NodeFS.rmSync(folder, { recursive: true, force: true }));
const write = (file: string, text: string) =>
  NodeFS.writeFileSync(NodePath.join(folder, file), text);
const read = (file: string) => NodeFS.readFileSync(NodePath.join(folder, file), "utf8");

it.effect("undoing the second message keeps what the person did after the first", () =>
  Effect.gen(function* () {
    const checkpoints = yield* CheckpointService.CheckpointServiceV2;
    const at = DateTime.makeUnsafe("2026-12-22T00:00:00.000Z");
    const nodeId = NodeId.make("node:1");
    const scope: OrchestrationV2CheckpointScope = {
      id: CheckpointScopeId.make("checkpoint-scope:sent"),
      threadId: ThreadId.make("thread:sent"),
      runId: RunId.make("run:1"),
      nodeId,
      parentScopeId: null,
      providerThreadId: ProviderThreadId.make("provider-thread:sent"),
      kind: "root_run",
      ordinalWithinParent: 0,
      advancesAppRunCount: true,
      cwd: folder,
      createdAt: at,
    };
    const send = (ordinalWithinScope: number) =>
      checkpoints.captureBaseline({
        scope,
        ordinalWithinScope,
        thread: { projectId: ProjectId.make("project:1"), worktreePath: null },
      });
    const answered = (ordinal: number) =>
      checkpoints.capture({
        scope,
        runId: RunId.make(`run:${ordinal}`),
        nodeId,
        ordinalWithinScope: ordinal,
        appRunOrdinal: ordinal,
        capturedAt: at,
      });

    yield* send(0);
    write("first.js", "by the chat\n");
    const first = yield* answered(1);
    write("notes.txt", "mine\n");
    write("app.js", "app, edited by me\n");
    yield* send(1);
    write("page.js", "by the chat\n");
    write("app.js", "app, edited by me, then by the chat\n");
    const second = yield* answered(2);

    const left = yield* checkpoints.undoOwnFiles({
      scope,
      before: first,
      after: second.ref,
      between: [],
      endedAt: Infinity,
      activity: { mine: [], others: [], othersWorked: false },
    });
    assert.deepEqual(left, []);
    assert.equal(read("notes.txt"), "mine\n");
    assert.equal(read("app.js"), "app, edited by me\n");
    assert.equal(read("first.js"), "by the chat\n");
    assert.isFalse(NodeFS.existsSync(NodePath.join(folder, "page.js")));
  }).pipe(Effect.provide(TestLayer)),
);
