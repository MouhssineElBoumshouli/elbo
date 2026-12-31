import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import {
  CommandId,
  ContextHandoffId,
  EventId,
  MessageId,
  NodeId,
  ProviderSessionId,
  ProviderThreadId,
  ProviderTurnId,
  RunAttemptId,
  RunId,
  ThreadId,
  TurnItemId,
} from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2DomainEvent } from "@t3tools/contracts/orchestrationV2";
import { ProviderDriverKind, ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as TestClock from "effect/testing/TestClock";

import * as CheckpointStore from "../checkpointing/CheckpointStore.ts";
import * as ServerConfig from "../config.ts";
import * as GitWorkflow from "../git/GitWorkflowService.ts";
import * as SqlitePersistence from "../persistence/Sqlite.ts";
import * as ServerSettings from "../serverSettings.ts";
import * as GitVcsDriver from "../vcs/GitVcsDriver.ts";
import * as VcsDriverRegistry from "../vcs/VcsDriverRegistry.ts";
import * as VcsProcess from "../vcs/VcsProcess.ts";
import * as TaskFolders from "../workspace/TaskFolders.ts";
import {
  layerTaskFoldersWithGit,
  taskFoldersTestProjectId as projectId,
  type TaskFoldersTestState,
} from "../workspace/TaskFolders.testkit.ts";
import * as WorkspaceFolders from "../workspace/WorkspaceFolders.ts";
import * as CheckpointCaptureService from "./CheckpointCaptureService.ts";
import * as CheckpointRollbackService from "./CheckpointRollbackService.ts";
import * as CheckpointService from "./CheckpointService.ts";
import * as EventSink from "./EventSink.ts";
import * as IdAllocator from "@t3tools/provider-core/server/IdAllocator";
import { sharedVersionRef } from "../team/share/sharedBranch.ts";
import * as ProjectionStore from "./ProjectionStore.ts";
import * as ProjectStore from "./ProjectStore.ts";
import * as ProviderAdapterRegistry from "./ProviderAdapterRegistry.ts";
import * as ThreadCommandExecutor from "./ThreadCommandExecutor.ts";
import * as ProviderReplayHarness from "../../testkit/ProviderReplayHarness.ts";
import { makeProviderThread, makeRun, makeThread } from "../../testkit/PersistenceFixtures.ts";
import { makeRollbackAdapter, makeRootTurnNode } from "../../testkit/CheckpointFixtures.ts";

const threadId = ThreadId.make("thread:task-folder-rewind");
const providerThreadId = ProviderThreadId.make("provider-thread:task-folder-rewind");
const providerInstanceId = ProviderInstanceId.make("codex");
const driver = ProviderDriverKind.make("codex");
const modelSelection = { instanceId: providerInstanceId, model: "test" };
const branch = "feature/rewind";

interface Options {
  /** The project folder is a repository, so the task folder checks it out; otherwise it is linked. */
  readonly projectIsRepository: boolean;
  /** team-layer: the thread works in the project's own folder, which other threads share. */
  readonly inProjectFolder?: boolean;
}

/** What the test supplies before the layer is built; the last commit's events land in `committed`. */
interface State extends TaskFoldersTestState {
  readonly committed: Array<OrchestrationV2DomainEvent>;
  /** team-layer: where each undo sent the provider's own conversation back to. */
  readonly rolledBackTo: Array<string>;
}

const layerFor = (state: State) => {
  const layerNode = NodeServices.layer;
  const layerConfig = Layer.effect(
    ServerConfig.ServerConfig,
    Effect.gen(function* () {
      const fileSystem = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const config = yield* ServerConfig.ServerConfig;
      const base = yield* fileSystem.realPath(
        yield* fileSystem.makeTempDirectoryScoped({ prefix: "t3-rewind-worktrees-" }),
      );
      const real = path.join(base, "real");
      yield* fileSystem.makeDirectory(real);
      return { ...config, worktreesDir: real };
    }),
  ).pipe(
    Layer.provide(ServerConfig.layerTest(process.cwd(), { prefix: "t3-rewind-" })),
    Layer.provide(layerNode),
  );
  const layerGit = GitVcsDriver.layer.pipe(
    Layer.provideMerge(layerConfig),
    Layer.provideMerge(layerNode),
  );
  const layerTaskFolders = layerTaskFoldersWithGit(state).pipe(Layer.provide(layerGit));
  const layerDatabase = SqlitePersistence.layerMemory;
  const layerProjects = ProjectStore.layer.pipe(Layer.provide(layerDatabase));
  const layerRuntime = ProviderReplayHarness.layerWithRegistry(
    { name: "checkpoint-rollback-task-folder" },
    ProviderAdapterRegistry.layerFromAdapters([
      makeRollbackAdapter({
        instanceId: providerInstanceId,
        driver,
        onRollbackThread: ({ target }) =>
          Effect.sync(() => {
            state.rolledBackTo.push(target.type);
          }),
      }),
    ]),
    {
      databaseLayer: layerDatabase,
      runEffectWorker: false,
      settings: {
        providerInstances: {
          [providerInstanceId]: { driver, enabled: true },
        },
      },
    },
  ).pipe(Layer.provide(NodeCrypto.layer), Layer.provide(layerNode));
  const layerVcs = VcsDriverRegistry.layer.pipe(
    Layer.provide(VcsProcess.layer.pipe(Layer.provide(layerNode))),
  );
  const layerCheckpointStore = CheckpointStore.layer.pipe(
    Layer.provide(layerVcs),
    Layer.provide(layerNode),
  );
  const layerCheckpoints = Layer.fresh(CheckpointService.layer).pipe(
    Layer.provide(
      Layer.mergeAll(
        IdAllocator.layer,
        layerNode,
        layerCheckpointStore,
        WorkspaceFolders.layer.pipe(
          Layer.provide(Layer.mergeAll(layerProjects, layerTaskFolders, layerGit)),
        ),
      ),
    ),
  );
  const { committed } = state;
  const layerEventSink = Layer.effect(
    EventSink.EventSinkV2,
    Effect.gen(function* () {
      const realSink = yield* EventSink.EventSinkV2;
      return EventSink.EventSinkV2.of({
        ...realSink,
        commitCommand: (input) =>
          realSink.commitCommand(input).pipe(
            Effect.tap(() =>
              Effect.sync(() => {
                committed.splice(0, committed.length, ...input.events);
              }),
            ),
          ),
        write: (input) =>
          realSink.write(input).pipe(
            Effect.tap(() =>
              Effect.sync(() => {
                committed.splice(0, committed.length, ...input.events);
              }),
            ),
          ),
      });
    }),
  ).pipe(Layer.provide(layerRuntime));
  const layerWorkflow = GitWorkflow.layerGitOnly.pipe(
    Layer.provide(layerVcs),
    Layer.provide(layerGit),
    Layer.provide(layerNode),
  );
  return Layer.mergeAll(
    layerGit,
    layerTaskFolders,
    layerProjects,
    layerRuntime,
    layerCheckpoints,
    IdAllocator.layer,
    Layer.fresh(CheckpointCaptureService.layer).pipe(
      Layer.provide(
        Layer.mergeAll(
          layerRuntime,
          layerCheckpoints,
          layerEventSink,
          IdAllocator.layer,
          ThreadCommandExecutor.layer,
        ),
      ),
    ),
    Layer.fresh(CheckpointRollbackService.layer).pipe(
      Layer.provide(
        Layer.mergeAll(
          layerRuntime,
          layerCheckpoints,
          layerEventSink,
          layerWorkflow,
          IdAllocator.layer,
          layerProjects,
          layerTaskFolders,
          layerConfig,
          layerNode,
          ServerSettings.layerTest(),
          ThreadCommandExecutor.layer,
        ),
      ),
    ),
  ).pipe(Layer.provideMerge(NodeCrypto.layer));
};

/**
 * A worktree thread of a project tracking the `api` and `web` repositories, on real Git. `api`
 * sits inside the project folder and `web` beside it.
 */
const taskFolderThread = Effect.fn(function* (state: State, options: Options) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const git = yield* GitVcsDriver.GitVcsDriver;
  const store = yield* ProjectionStore.ProjectionStoreV2;
  const taskFolders = yield* TaskFolders.TaskFolders;
  const checkpoints = yield* CheckpointService.CheckpointServiceV2;
  const capture = yield* CheckpointCaptureService.CheckpointCaptureServiceV2;
  const rollbacks = yield* CheckpointRollbackService.CheckpointRollbackServiceV2;
  const ids = yield* IdAllocator.IdAllocatorV2;
  const { committed } = state;
  const now = yield* DateTime.now;
  const tmp = yield* fileSystem.realPath(
    yield* fileSystem.makeTempDirectoryScoped({ prefix: "t3-rewind-" }),
  );
  const run = (cwd: string, ...args: ReadonlyArray<string>) =>
    git.execute({ operation: "rewind-test", cwd, args }).pipe(
      Effect.map((result) => result.stdout.trim()),
      Effect.orDie,
    );
  const write = (file: string, contents: string) =>
    fileSystem
      .makeDirectory(path.dirname(file), { recursive: true })
      .pipe(Effect.andThen(fileSystem.writeFileString(file, contents)), Effect.orDie);
  const read = (file: string) =>
    fileSystem.readFileString(file).pipe(Effect.orElseSucceed(() => null));
  const repository = Effect.fnUntraced(function* (folder: string) {
    yield* write(path.join(folder, "README.md"), "start\n");
    yield* run(folder, "init", "-b", "main");
    yield* run(folder, "config", "user.email", "rewind@example.test");
    yield* run(folder, "config", "user.name", "Rewind");
    yield* run(folder, "add", ".");
    yield* run(folder, "commit", "-m", "initial");
  });
  const shop = path.join(tmp, "shop");
  yield* write(path.join(shop, "AGENTS.md"), "rules\n");
  if (options.projectIsRepository) yield* repository(shop);
  yield* repository(path.join(shop, "api"));
  yield* repository(path.join(tmp, "web"));
  state.workspaceRoot = shop;
  state.trackedFolders = [
    { path: path.join(shop, "api"), name: "api" },
    { path: path.join(tmp, "web"), name: "web" },
  ];
  const plan = yield* taskFolders.plan({ projectId });
  // On the live clock a new worktree swaps in a refreshed index a second later, briefly holding
  // index.lock; a rewind landing then fails. The test clock keeps that refresh in the foreground.
  const { taskFolder } = yield* taskFolders
    .create({
      plan: plan!,
      branch,
      projectStart: { refName: "main", baseRefName: "main" },
      startFromOrigin: false,
      projectCommands: "permitted",
    })
    .pipe(Effect.provide(TestClock.layer()));
  const cwd = options.inProjectFolder === true ? shop : taskFolder.projectPath;
  const worktreePath = options.inProjectFolder === true ? null : cwd;
  const folders = {
    shop: cwd,
    api: path.join(cwd, "api"),
    web: path.join(taskFolder.root, "web"),
  };

  const rootScope = yield* checkpoints.prepareRootRunScope({
    threadId,
    runId: RunId.make("run:rewind:1"),
    rootNodeId: NodeId.make("node:rewind:1"),
    providerThreadId,
    cwd,
    createdAt: now,
  });
  let sequence = 0;
  type EventInput<Event = OrchestrationV2DomainEvent> = Event extends OrchestrationV2DomainEvent
    ? Omit<Event, "id" | "occurredAt" | "threadId">
    : never;
  const apply = (event: EventInput, inThread = threadId) =>
    store
      .apply({
        ...event,
        id: EventId.make(`event:rewind:${sequence++}`),
        threadId: inThread,
        occurredAt: now,
      } as OrchestrationV2DomainEvent)
      .pipe(Effect.orDie);
  const createThread = (id: ThreadId) =>
    apply(
      {
        type: "thread.created",
        payload: makeThread(id, now, {
          projectId,
          title: "Rewind",
          providerInstanceId,
          modelSelection,
          branch,
          worktreePath,
          activeProviderThreadId: providerThreadId,
        }),
      },
      id,
    );
  if (options.inProjectFolder === true) {
    const at = DateTime.formatIso(now);
    yield* (yield* ProjectStore.ProjectStoreV2)
      .apply({
        sequence: 0,
        eventId: EventId.make("event:rewind:project"),
        aggregateKind: "project",
        aggregateId: projectId,
        occurredAt: at,
        commandId: null,
        causationEventId: null,
        correlationId: null,
        metadata: {},
        type: "project.created",
        payload: {
          projectId,
          title: "Shop",
          workspaceRoot: shop,
          defaultModelSelection: null,
          scripts: [],
          createdAt: at,
          updatedAt: at,
        },
      })
      .pipe(Effect.orDie);
  }
  yield* createThread(threadId);
  yield* apply({
    type: "provider-thread.updated",
    payload: makeProviderThread(threadId, providerThreadId, now, {
      driver,
      providerInstanceId,
      providerSessionId: ProviderSessionId.make("provider-session:rewind"),
    }),
  });
  yield* apply({ type: "checkpoint-scope.created", payload: rootScope });

  /** Records that `inThread` said it edited these files in run `ordinal`. */
  const edited = (inThread: ThreadId, ordinal: number, names: ReadonlyArray<string>) =>
    apply(
      {
        type: "turn-item.updated",
        payload: {
          type: "file_change",
          id: TurnItemId.make(`item:${inThread}:${ordinal}`),
          threadId: inThread,
          runId: RunId.make(inThread === threadId ? `run:rewind:${ordinal}` : `run:${inThread}`),
          nodeId: null,
          providerThreadId: null,
          providerTurnId: null,
          nativeItemRef: null,
          parentItemId: null,
          ordinal,
          status: "completed",
          title: null,
          startedAt: now,
          completedAt: now,
          updatedAt: now,
          fileName: names[0]!,
          changes: names.map((name) => ({ operation: "update", path: path.join(cwd, name) })),
        },
      },
      inThread,
    );
  /** Another thread of the same project edits files at the same time. */
  const otherThreadEdited = Effect.fnUntraced(function* (names: ReadonlyArray<string>) {
    const other = ThreadId.make("thread:other");
    yield* createThread(other);
    yield* apply(
      {
        type: "run.created",
        payload: makeRun(other, RunId.make(`run:${other}`), now, {
          providerInstanceId,
          modelSelection,
        }),
      },
      other,
    );
    yield* edited(other, 1, names);
  });

  /** One turn: baseline, the turn's edits, then the capture. Returns the files each folder recorded. */
  const turn = Effect.fnUntraced(function* (
    ordinal: number,
    edits: Effect.Effect<void>,
    nativeThreadId?: string,
  ) {
    const key = String(ordinal);
    const runId = RunId.make(`run:rewind:${key}`);
    const nodeId = NodeId.make(`node:rewind:${key}`);
    const attemptId = RunAttemptId.make(`attempt:rewind:${key}`);
    const turnId = ProviderTurnId.make(`turn:rewind:${key}`);
    yield* apply({
      type: "run.created",
      payload: makeRun(threadId, runId, now, {
        ordinal,
        providerInstanceId,
        modelSelection,
        providerThreadId,
        userMessageId: MessageId.make(`message:rewind:${key}`),
        rootNodeId: nodeId,
        activeAttemptId: attemptId,
        status: "waiting",
      }),
    });
    yield* apply({
      type: "node.updated",
      payload: {
        ...makeRootTurnNode(threadId, runId, nodeId, rootScope.id, providerThreadId, now, {
          status: "waiting",
        }),
        providerTurnId: turnId,
      },
    });
    yield* apply({
      type: "run-attempt.created",
      runId,
      payload: {
        id: attemptId,
        runId,
        attemptOrdinal: 1,
        rootNodeId: nodeId,
        providerInstanceId,
        providerThreadId,
        providerTurnId: turnId,
        ...(nativeThreadId === undefined ? {} : { nativeThreadId }),
        reason: "initial",
        status: "completed",
        startedAt: now,
        completedAt: now,
      },
    });
    yield* apply({
      type: "provider-turn.updated",
      payload: {
        id: turnId,
        providerThreadId,
        nodeId,
        runAttemptId: attemptId,
        nativeTurnRef: { driver, nativeId: `native-turn:${key}`, strength: "strong" },
        ordinal,
        status: "completed",
        startedAt: now,
        completedAt: now,
      },
    });
    yield* checkpoints
      .captureBaseline({
        scope: rootScope,
        ordinalWithinScope: ordinal - 1,
        thread: { projectId, worktreePath },
      })
      .pipe(Effect.orDie);
    yield* edits;
    yield* capture.execute({ threadId, runId, scopeId: rootScope.id }).pipe(Effect.orDie);
    const scopes = yield* recordedScopes;
    return Object.fromEntries(
      committed.flatMap((event) =>
        event.type === "checkpoint.captured" && event.payload.runId !== null
          ? [
              [
                scopes.get(event.payload.scopeId) ?? "shop",
                event.payload.files.map((file) => file.path),
              ],
            ]
          : [],
      ),
    );
  });
  const records = store
    .getThreadRecords(threadId, ["runs", "checkpoints", "checkpointScopes"])
    .pipe(Effect.orDie);
  const recordedScopes = records.pipe(
    Effect.map(
      ({ checkpointScopes }) =>
        new Map(
          checkpointScopes.flatMap((scope) =>
            scope.label === undefined ? [] : [[scope.id, scope.label] as const],
          ),
        ),
    ),
  );
  /** Rewinds to the end of run `ordinal`, restoring files. */
  const rewind = Effect.fnUntraced(function* (
    ordinal: number,
    requestId?: CommandId,
    restoreFiles?: boolean,
  ) {
    const checkpointId = yield* ids.allocate
      .checkpoint({ checkpointScopeId: rootScope.id, name: String(ordinal) })
      .pipe(Effect.orDie);
    yield* rollbacks.execute({
      threadId,
      providerThreadId,
      checkpointId,
      scopeId: rootScope.id,
      ...(requestId === undefined ? {} : { requestId }),
      ...(restoreFiles === undefined ? {} : { restoreFiles }),
    });
  });
  /** Run statuses by ordinal, and each folder's checkpoint statuses by ordinal. */
  const recorded = Effect.gen(function* () {
    const { runs, checkpoints: all } = yield* records;
    const scopes = yield* recordedScopes;
    const statuses: Record<string, Record<number, string>> = {};
    for (const checkpoint of all) {
      (statuses[scopes.get(checkpoint.scopeId) ?? "shop"] ??= {})[checkpoint.ordinalWithinScope] =
        checkpoint.status;
    }
    return {
      runs: runs.toSorted((left, right) => left.ordinal - right.ordinal).map((run) => run.status),
      checkpoints: statuses,
    };
  });
  return {
    path,
    fileSystem,
    run,
    write,
    read,
    folders,
    taskFolder,
    turn,
    rewind,
    recorded,
    records,
    apply,
    edited,
    otherThreadEdited,
    committed,
    rolledBackTo: state.rolledBackTo,
  };
});

const withThread = <A, E>(
  options: Options,
  test: (
    thread: Effect.Success<ReturnType<typeof taskFolderThread>>,
  ) => Effect.Effect<A, E, Layer.Success<ReturnType<typeof layerFor>>>,
) => {
  const state: State = {
    workspaceRoot: "/unset",
    trackedFolders: [],
    thread: null,
    committed: [],
    rolledBackTo: [],
  };
  return taskFolderThread(state, options).pipe(
    Effect.flatMap(test),
    Effect.provide(layerFor(state)),
    Effect.scoped,
  );
};

it.live("rewinds the project folder and every repository a discarded turn changed", () =>
  withThread({ projectIsRepository: true }, (thread) =>
    Effect.gen(function* () {
      const { path, folders, write, read } = thread;
      const file = (folder: keyof typeof folders, name = "a.txt") =>
        path.join(folders[folder], name);
      yield* thread.turn(
        1,
        Effect.all([write(file("shop"), "1"), write(file("api"), "1"), write(file("web"), "1")]),
      );
      yield* thread.turn(2, Effect.all([write(file("shop"), "2"), write(file("api"), "2")]));
      yield* thread.turn(
        3,
        Effect.all([
          write(file("shop", "new.txt"), "3"),
          write(file("api", "new.txt"), "3"),
          write(file("web"), "3"),
        ]),
      );

      yield* thread.rewind(1);

      assert.deepEqual(
        yield* Effect.all([
          read(file("shop")),
          read(file("shop", "new.txt")),
          read(file("api")),
          read(file("api", "new.txt")),
          read(file("web")),
        ]),
        ["1", null, "1", null, "1"],
      );
      // The project folder's restore left the worktree inside it checked out.
      assert.equal(yield* thread.run(folders.api, "rev-parse", "--abbrev-ref", "HEAD"), branch);
      const recorded = yield* thread.recorded;
      assert.deepEqual(recorded.runs, ["completed", "rolled_back", "rolled_back"]);
      assert.deepEqual(recorded.checkpoints, {
        shop: { 0: "ready", 1: "ready", 2: "stale", 3: "stale" },
        api: { 0: "ready", 1: "ready", 2: "stale", 3: "stale" },
        web: { 0: "ready", 1: "ready", 2: "stale", 3: "stale" },
      });

      // The next turn starts from what the rewind restored, in every folder.
      assert.deepEqual(yield* thread.turn(4, write(file("api"), "again")), {
        shop: [],
        api: ["a.txt"],
      });
    }),
  ),
);

it.live("rewinds a linked project folder's repositories to how each was before the turn", () =>
  withThread({ projectIsRepository: false }, (thread) =>
    Effect.gen(function* () {
      const { path, folders, write, read } = thread;
      yield* thread.turn(1, write(path.join(folders.api, "a.txt"), "1"));
      yield* thread.turn(2, write(path.join(folders.api, "a.txt"), "2"));
      // The first turn to change web: it has no checkpoint at the turn the rewind goes back to.
      yield* thread.turn(3, write(path.join(folders.web, "a.txt"), "3"));
      assert.deepEqual((yield* thread.recorded).checkpoints, {
        shop: { 0: "missing", 1: "missing", 2: "missing", 3: "missing" },
        api: { 0: "ready", 1: "ready", 2: "ready" },
        web: { 2: "ready", 3: "ready" },
      });

      yield* thread.rewind(1);

      assert.deepEqual(
        yield* Effect.all([
          read(path.join(folders.api, "a.txt")),
          read(path.join(folders.web, "a.txt")),
          read(path.join(folders.web, "README.md")),
          read(path.join(folders.shop, "AGENTS.md")),
        ]),
        ["1", null, "start\n", "rules\n"],
      );
      assert.deepEqual((yield* thread.recorded).runs, ["completed", "rolled_back", "rolled_back"]);
      // A turn that changes only web lists web's file alone, against what the rewind left.
      assert.deepEqual(yield* thread.turn(4, write(path.join(folders.web, "b.txt"), "again")), {
        shop: [],
        web: ["b.txt"],
      });
    }),
  ),
);

it.live("names the repositories a rewind could not restore when a baseline is lost", () =>
  withThread({ projectIsRepository: false }, (thread) =>
    Effect.gen(function* () {
      const { path, folders, write, read } = thread;
      const store = yield* ProjectionStore.ProjectionStoreV2;
      yield* thread.turn(1, write(path.join(folders.api, "a.txt"), "1"));
      yield* thread.turn(2, write(path.join(folders.api, "a.txt"), "2"));
      yield* thread.turn(3, write(path.join(folders.web, "a.txt"), "3"));
      // web's only record of how it was before turn 3 is lost.
      const { checkpoints, checkpointScopes } = yield* thread.records;
      const web = checkpointScopes.find((scope) => scope.label === "web")!;
      const baseline = checkpoints.find(
        (checkpoint) => checkpoint.scopeId === web.id && checkpoint.runId === null,
      )!;
      yield* thread.apply({
        type: "checkpoint.captured",
        nodeId: baseline.nodeId,
        payload: { ...baseline, status: "missing" },
      });
      const ran = checkpoints.find(
        (checkpoint) => checkpoint.scopeId === web.id && checkpoint.runId !== null,
      )!;
      yield* thread.apply({
        type: "checkpoint.captured",
        nodeId: ran.nodeId,
        payload: { ...ran, status: "ready" },
      });
      const requestId = CommandId.make("command:rewind:unrestored");

      yield* thread.rewind(1, requestId);

      assert.deepEqual(
        yield* Effect.all([
          read(path.join(folders.api, "a.txt")),
          read(path.join(folders.web, "a.txt")),
        ]),
        ["1", "3"],
      );
      assert.deepEqual((yield* store.getThread(threadId)).rollbackUnrestored, {
        requestId,
        repositories: ["web"],
      });
    }),
  ),
);

it.live("puts restored folders back when a later folder's restore fails", () =>
  withThread({ projectIsRepository: true }, (thread) =>
    Effect.gen(function* () {
      const { path, folders, write, read, taskFolder } = thread;
      const edit = (contents: string) =>
        Effect.all([
          write(path.join(folders.shop, "a.txt"), contents),
          write(path.join(folders.api, "a.txt"), contents),
          write(path.join(folders.web, "a.txt"), contents),
        ]);
      yield* thread.turn(1, edit("1"));
      yield* thread.turn(2, edit("2"));
      // Repositories restore in the order the task folder lists them: the last one's fails.
      const last = taskFolder.repositories.at(-1)!.worktreePath;
      const lock = path.resolve(
        last,
        yield* thread.run(last, "rev-parse", "--git-path", "index.lock"),
      );
      // Staged for a commit, then edited again.
      for (const cwd of Object.values(folders)) {
        yield* write(path.join(cwd, "staged.txt"), "staged");
        yield* thread.run(cwd, "add", "a.txt", "staged.txt");
        yield* write(path.join(cwd, "staged.txt"), "edited");
      }
      const staging = Effect.forEach(Object.values(folders), (cwd) =>
        Effect.all([
          thread.run(cwd, "ls-files", "--stage"),
          thread.run(cwd, "status", "--porcelain"),
        ]),
      );
      const before = yield* staging;
      yield* write(lock, "");

      const failed = yield* thread.rewind(1).pipe(Effect.flip);

      assert.equal(failed.reason, "unexpected-failure");
      assert.deepEqual(
        yield* Effect.all([
          read(path.join(folders.shop, "a.txt")),
          read(path.join(folders.api, "a.txt")),
          read(path.join(folders.web, "a.txt")),
        ]),
        ["2", "2", "2"],
      );
      assert.deepEqual(yield* staging, before);
      const recorded = yield* thread.recorded;
      assert.deepEqual(recorded.runs, ["completed", "completed"]);
      assert.deepEqual(recorded.checkpoints.api, { 0: "ready", 1: "ready", 2: "ready" });
    }),
  ),
);

it.live("restores a task folder storage cleanup removed before rewinding it", () =>
  withThread({ projectIsRepository: true }, (thread) =>
    Effect.gen(function* () {
      const { path, folders, write, read, taskFolder, fileSystem } = thread;
      const taskFolders = yield* TaskFolders.TaskFolders;
      const edit = (contents: string) =>
        Effect.all([
          write(path.join(folders.api, "a.txt"), contents),
          write(path.join(folders.web, "a.txt"), contents),
        ]);
      yield* thread.turn(1, edit("1"));
      yield* thread.turn(2, edit("2"));
      const removal = yield* taskFolders.remove({
        root: taskFolder.root,
        force: true,
        forget: false,
        projectCommands: "permitted",
      });
      assert.deepEqual(removal.kept, []);
      assert.isFalse(yield* fileSystem.exists(taskFolder.root));

      yield* thread.rewind(1);

      assert.deepEqual(
        yield* Effect.all([
          read(path.join(folders.shop, "AGENTS.md")),
          read(path.join(folders.api, "a.txt")),
          read(path.join(folders.web, "a.txt")),
        ]),
        ["rules\n", "1", "1"],
      );
      assert.equal(yield* thread.run(folders.web, "rev-parse", "--abbrev-ref", "HEAD"), branch);
    }),
  ),
);

it.live("a second rewind does not name a repository the first rewind already restored", () =>
  withThread({ projectIsRepository: true }, (thread) =>
    Effect.gen(function* () {
      const { path, folders, write, read } = thread;
      const store = yield* ProjectionStore.ProjectionStoreV2;
      yield* thread.turn(1, write(path.join(folders.api, "a.txt"), "1"));
      yield* thread.turn(2, write(path.join(folders.web, "a.txt"), "2"));
      yield* thread.rewind(0, CommandId.make("command:rewind:first"));
      assert.isUndefined((yield* store.getThread(threadId)).rollbackUnrestored);
      yield* thread.turn(3, write(path.join(folders.api, "a.txt"), "3"));

      yield* thread.rewind(0, CommandId.make("command:rewind:second"));

      assert.deepEqual(
        yield* Effect.all([
          read(path.join(folders.api, "a.txt")),
          read(path.join(folders.web, "a.txt")),
        ]),
        [null, null],
      );
      assert.isUndefined((yield* store.getThread(threadId)).rollbackUnrestored);
    }),
  ),
);

it.live("a rewind marks a discarded turn's failed repository snapshot stale", () =>
  withThread({ projectIsRepository: true }, (thread) =>
    Effect.gen(function* () {
      const { path, folders, write } = thread;
      yield* thread.turn(1, write(path.join(folders.api, "a.txt"), "1"));
      yield* thread.turn(2, write(path.join(folders.web, "a.txt"), "2"));
      // web's snapshot of turn 2 failed to capture.
      const { checkpoints, checkpointScopes } = yield* thread.records;
      const web = checkpointScopes.find((scope) => scope.label === "web")!;
      const ran = checkpoints.find(
        (checkpoint) => checkpoint.scopeId === web.id && checkpoint.runId !== null,
      )!;
      yield* thread.apply({
        type: "checkpoint.captured",
        nodeId: ran.nodeId,
        payload: { ...ran, status: "error" },
      });

      yield* thread.rewind(1);

      assert.equal((yield* thread.recorded).checkpoints.web?.[2], "stale");
    }),
  ),
);

it.live("a rewind marks a linked project folder's discarded root checkpoints stale", () =>
  withThread({ projectIsRepository: false }, (thread) =>
    Effect.gen(function* () {
      const { path, folders, write } = thread;
      yield* thread.turn(1, write(path.join(folders.api, "a.txt"), "1"));
      yield* thread.turn(2, write(path.join(folders.api, "a.txt"), "2"));
      yield* thread.turn(3, write(path.join(folders.api, "a.txt"), "3"));

      yield* thread.rewind(1);

      assert.deepEqual((yield* thread.recorded).checkpoints.shop, {
        0: "missing",
        1: "missing",
        2: "stale",
        3: "stale",
      });
    }),
  ),
);

// team-layer
it.live("in the project's own folder, takes back only this thread's files and names the rest", () =>
  withThread({ projectIsRepository: true, inProjectFolder: true }, (thread) =>
    Effect.gen(function* () {
      const { path, folders, write, read } = thread;
      const file = (name: string) => path.join(folders.shop, name);
      yield* thread.turn(1, write(file("app.js"), "1"));
      yield* thread.turn(
        2,
        Effect.all([
          write(file("app.js"), "2"),
          write(file("both.js"), "2"),
          write(file("theirs.js"), "other"),
          thread.edited(threadId, 2, ["app.js", "both.js"]),
          thread.otherThreadEdited(["both.js", "theirs.js"]),
        ]),
      );
      yield* write(file("later.js"), "by hand");

      yield* thread.rewind(1, CommandId.make("command:rewind"));

      assert.deepEqual(
        yield* Effect.forEach(["app.js", "both.js", "theirs.js", "later.js"], (name) =>
          read(file(name)),
        ),
        ["1", "2", "other", "by hand"],
      );
      assert.deepEqual((yield* thread.recorded).runs, ["completed", "rolled_back"]);
      const store = yield* ProjectionStore.ProjectionStoreV2;
      assert.deepEqual((yield* store.getThread(threadId)).rollbackUnrestored?.files, ["both.js"]);
    }),
  ),
);

// team-layer
it.live("an undo leaves what an earlier undo kept and what the person wrote since", () =>
  withThread({ projectIsRepository: true, inProjectFolder: true }, (thread) =>
    Effect.gen(function* () {
      const { path, folders, write, read } = thread;
      const file = (name: string) => path.join(folders.shop, name);
      const state = Effect.forEach(["app.js", "kept.js", "homework.txt", "third.js"], (name) =>
        read(file(name)),
      );
      yield* thread.turn(1, write(file("app.js"), "1"));
      yield* thread.turn(2, write(file("kept.js"), "2"));
      yield* thread.rewind(1, undefined, false);
      yield* write(file("homework.txt"), "by hand");
      yield* thread.turn(3, write(file("third.js"), "3"));

      yield* thread.rewind(1, CommandId.make("command:second-undo"));
      assert.deepEqual(yield* state, ["1", "2", "by hand", null]);

      // Undoing further back crosses the hole the first undo left.
      yield* thread.turn(4, write(file("third.js"), "4"));
      yield* thread.rewind(0, CommandId.make("command:third-undo"));
      assert.deepEqual(yield* state, [null, "2", "by hand", null]);
    }),
  ),
);

// team-layer
it.live(
  "an undo leaves the person's own work when a queued message was removed before or after",
  () =>
    withThread({ projectIsRepository: true, inProjectFolder: true }, (thread) =>
      Effect.gen(function* () {
        const { path, folders, write, read } = thread;
        const now = yield* DateTime.now;
        const file = (name: string) => path.join(folders.shop, name);
        const removedFromQueue = (ordinal: number) =>
          thread.apply({
            type: "run.created",
            payload: makeRun(threadId, RunId.make(`run:rewind:${ordinal}`), now, {
              ordinal,
              providerInstanceId,
              modelSelection,
              status: "cancelled",
              startedAt: null,
              completedAt: now,
            }),
          });
        yield* thread.turn(1, write(file("app.js"), "1"));
        yield* removedFromQueue(2);
        yield* write(file("homework.txt"), "by hand");
        yield* thread.turn(3, write(file("third.js"), "3"));
        yield* removedFromQueue(4);
        yield* write(file("later.txt"), "by hand");

        yield* thread.rewind(1, CommandId.make("command:undo"));
        assert.deepEqual(
          yield* Effect.forEach(["app.js", "homework.txt", "third.js", "later.txt"], (name) =>
            read(file(name)),
          ),
          ["1", "by hand", null, "by hand"],
        );

        // Nothing but a removed message to undo: no file is anyone's to put back.
        yield* removedFromQueue(5);
        yield* write(file("app.js"), "by hand");
        yield* thread.rewind(1, CommandId.make("command:undo-removed"));
        assert.deepEqual(yield* read(file("app.js")), "by hand");
      }),
    ),
);

// team-layer
it.live("in a chat's own copy, an undo leaves what an earlier undo kept", () =>
  withThread({ projectIsRepository: true }, (thread) =>
    Effect.gen(function* () {
      const { path, folders, write, read } = thread;
      const kept = [path.join(folders.shop, "kept.js"), path.join(folders.api, "kept.js")];
      const next = [path.join(folders.shop, "next.js"), path.join(folders.api, "next.js")];
      const writeAll = (files: ReadonlyArray<string>) =>
        Effect.forEach(files, (target) => write(target, "x"), { discard: true });
      yield* thread.turn(1, writeAll(kept));
      yield* thread.rewind(0, undefined, false);
      yield* thread.turn(2, writeAll(next));

      yield* thread.rewind(0);
      assert.deepEqual(yield* Effect.forEach([...kept, ...next], read), ["x", "x", null, null]);
    }),
  ),
);

// team-layer
it.live("in a chat's own copy, undoing far back leaves what an earlier undo kept", () =>
  withThread({ projectIsRepository: true }, (thread) =>
    Effect.gen(function* () {
      const { path, folders, write, read } = thread;
      const inBoth = (name: string) => [
        path.join(folders.shop, name),
        path.join(folders.api, name),
      ];
      const writeBoth = (name: string, contents: string) =>
        Effect.forEach(inBoth(name), (file) => write(file, contents), { discard: true });
      const state = (...names: ReadonlyArray<string>) =>
        Effect.forEach(names, (name) => Effect.forEach(inBoth(name), read));
      yield* thread.turn(1, writeBoth("first.js", "1"));
      yield* thread.turn(2, writeBoth("kept.js", "2"));
      yield* thread.rewind(1, undefined, false);
      yield* thread.turn(3, writeBoth("third.js", "3"));

      yield* thread.rewind(0);
      assert.deepEqual(yield* state("first.js", "kept.js", "third.js"), [
        [null, null],
        ["2", "2"],
        [null, null],
      ]);
    }),
  ),
);

// team-layer
it.live(
  "in a chat's own copy, several kept messages and a commit survive undoing to the start",
  () =>
    withThread({ projectIsRepository: true }, (thread) =>
      Effect.gen(function* () {
        const { path, folders, fileSystem, run, write, read } = thread;
        const shop = (name: string) => path.join(folders.shop, name);
        const api = (name: string) => path.join(folders.api, name);
        yield* thread.turn(
          1,
          Effect.all([write(shop("first.js"), "1"), write(shop("shared.js"), "1")]),
        );
        yield* thread.turn(
          2,
          Effect.gen(function* () {
            yield* write(shop("shared.js"), "2");
            yield* fileSystem.remove(shop("AGENTS.md")).pipe(Effect.orDie);
            yield* write(api("kept.js"), "2");
            yield* run(folders.api, "add", ".");
            yield* run(folders.api, "commit", "-m", "kept");
          }),
        );
        yield* thread.rewind(1, undefined, false);
        yield* thread.turn(3, write(shop("third.js"), "3"));
        yield* thread.turn(4, write(shop("kept.js"), "4"));
        yield* thread.rewind(3, undefined, false);
        yield* thread.turn(5, write(shop("fifth.js"), "5"));

        yield* thread.rewind(0, CommandId.make("command:far"));
        assert.deepEqual(
          yield* Effect.forEach(
            [
              shop("first.js"),
              shop("third.js"),
              shop("fifth.js"),
              shop("AGENTS.md"),
              shop("shared.js"),
              shop("kept.js"),
              api("kept.js"),
            ],
            read,
          ),
          [null, null, null, null, "2", "4", "2"],
        );
        const store = yield* ProjectionStore.ProjectionStoreV2;
        assert.deepEqual((yield* store.getThread(threadId)).rollbackUnrestored?.files, [
          "shared.js",
        ]);
      }),
    ),
);

// team-layer
it.live(
  "in a chat's own copy, an undo leaves everything when a point around a kept message is lost",
  () =>
    withThread({ projectIsRepository: true }, (thread) =>
      Effect.gen(function* () {
        const { path, folders, run, write, read } = thread;
        const file = (name: string) => path.join(folders.shop, name);
        yield* thread.turn(1, write(file("first.js"), "1"));
        yield* thread.turn(2, write(file("kept.js"), "2"));
        yield* thread.rewind(1, undefined, false);
        yield* thread.turn(3, write(file("third.js"), "3"));
        const points = (yield* run(folders.shop, "for-each-ref", "--format=%(refname)"))
          .split("\n")
          .filter((ref) => ref.endsWith("/ordinal/2"));
        assert.isNotEmpty(points);
        yield* Effect.forEach(points, (ref) => run(folders.shop, "update-ref", "-d", ref));

        yield* thread.rewind(0);
        assert.deepEqual(
          yield* Effect.forEach(["first.js", "kept.js", "third.js"], (name) => read(file(name))),
          ["1", "2", "3"],
        );
      }),
    ),
);

// team-layer
it.live("in a chat's own copy, nothing goes when the point after a kept message is lost", () =>
  withThread({ projectIsRepository: true }, (thread) =>
    Effect.gen(function* () {
      const { path, folders, run, write, read } = thread;
      const file = (name: string) => path.join(folders.shop, name);
      yield* thread.turn(1, write(file("kept.js"), "1"));
      yield* thread.rewind(0, undefined, false);
      yield* thread.turn(2, write(file("second.js"), "2"));
      const points = (yield* run(folders.shop, "for-each-ref", "--format=%(refname)"))
        .split("\n")
        .filter((ref) => /\/ordinal\/1(-sent)?$/.test(ref));
      assert.isNotEmpty(points);
      yield* Effect.forEach(points, (ref) => run(folders.shop, "update-ref", "-d", ref));

      yield* thread.rewind(0, CommandId.make("command:lost"));
      assert.equal(yield* read(file("kept.js")), "1");
      assert.equal(yield* read(file("second.js")), "2");
      assert.deepEqual((yield* thread.recorded).runs, ["rolled_back", "rolled_back"]);
      const store = yield* ProjectionStore.ProjectionStoreV2;
      const { rollbackUnrestored } = yield* store.getThread(threadId);
      assert.deepEqual(rollbackUnrestored?.files, ["kept.js", "second.js"]);
    }),
  ),
);

// team-layer
it.live("what an earlier undone message shared from a repository stays shared", () =>
  withThread({ projectIsRepository: true }, (thread) =>
    Effect.gen(function* () {
      const { path, folders, run, write, read } = thread;
      const draft = path.join(folders.api, "draft.js");
      yield* thread.turn(1, write(path.join(folders.shop, "first.js"), "1"));
      yield* thread.turn(2, write(path.join(folders.api, "kept.js"), "2"));
      yield* run(folders.api, "add", ".");
      yield* run(folders.api, "commit", "-m", "Share kept");
      yield* run(folders.api, "update-ref", sharedVersionRef("main"), "HEAD");
      const shared = yield* run(folders.api, "rev-parse", "HEAD");
      yield* write(draft, "2");
      yield* thread.rewind(1, undefined, false);
      yield* thread.turn(3, write(path.join(folders.shop, "third.js"), "3"));

      yield* thread.rewind(0);
      assert.equal(yield* run(folders.api, "rev-parse", "HEAD"), shared);
      assert.equal(yield* read(draft), "2");
      assert.equal(yield* read(path.join(folders.shop, "first.js")), null);
    }),
  ),
);

// team-layer
it.live("leaves a repository as it is when the point after a kept message is lost there", () =>
  withThread({ projectIsRepository: true }, (thread) =>
    Effect.gen(function* () {
      const { path, folders, run, write, read } = thread;
      const kept = path.join(folders.api, "kept.js");
      const second = path.join(folders.api, "second.js");
      yield* thread.turn(1, write(kept, "1"));
      yield* thread.rewind(0, undefined, false);
      yield* thread.turn(2, write(second, "2"));
      const points = (yield* run(folders.api, "for-each-ref", "--format=%(refname)"))
        .split("\n")
        .filter((ref) => /\/ordinal\/1(-sent)?$/.test(ref));
      assert.isNotEmpty(points);
      yield* Effect.forEach(points, (ref) => run(folders.api, "update-ref", "-d", ref));

      yield* thread.rewind(0);
      assert.deepEqual(yield* Effect.forEach([kept, second], read), ["1", "2"]);
      assert.deepEqual((yield* thread.recorded).runs, ["rolled_back", "rolled_back"]);
    }),
  ),
);

// team-layer
it.live("in a chat's own copy, an undo that fails in one repository changes none", () =>
  withThread({ projectIsRepository: true }, (thread) =>
    Effect.gen(function* () {
      const { path, folders, fileSystem, run, write, read } = thread;
      const inBoth = (name: string) => [
        path.join(folders.shop, name),
        path.join(folders.api, name),
      ];
      const writeBoth = (name: string, contents: string) =>
        Effect.forEach(inBoth(name), (file) => write(file, contents), { discard: true });
      yield* thread.turn(1, writeBoth("first.js", "1"));
      yield* thread.turn(2, writeBoth("kept.js", "2"));
      yield* thread.rewind(1, undefined, false);
      const lock = `${path.resolve(folders.api, yield* run(folders.api, "rev-parse", "--git-path", "index"))}.lock`;
      yield* write(lock, "");

      assert.isTrue(Exit.isFailure(yield* Effect.exit(thread.rewind(0))));
      const state = Effect.forEach([...inBoth("first.js"), ...inBoth("kept.js")], read);
      assert.deepEqual(yield* state, ["1", "1", "2", "2"]);

      yield* fileSystem.remove(lock).pipe(Effect.orDie);
      yield* thread.rewind(0);
      assert.deepEqual(yield* state, [null, null, "2", "2"]);
      const refs = yield* run(folders.shop, "for-each-ref", "--format=%(refname)");
      assert.notMatch(refs, /kept|pre-rewind/);
    }),
  ),
);

// team-layer
it.live("undoes to the start when only an earlier undone message changed a repository", () =>
  withThread({ projectIsRepository: false }, (thread) =>
    Effect.gen(function* () {
      const { path, folders, write, read } = thread;
      yield* thread.turn(1, write(path.join(folders.api, "kept.js"), "1"));
      yield* thread.rewind(0, undefined, false);
      yield* thread.turn(2, write(path.join(folders.shop, "plain.txt"), "2"));

      yield* thread.rewind(0);
      assert.equal(yield* read(path.join(folders.api, "kept.js")), "1");
      assert.deepEqual((yield* thread.recorded).runs, ["rolled_back", "rolled_back"]);
    }),
  ),
);

// team-layer
it.live("in a chat's own copy, an undo leaves what an undo of a later message kept", () =>
  withThread({ projectIsRepository: true }, (thread) =>
    Effect.gen(function* () {
      const { path, folders, write, read } = thread;
      const inBoth = (name: string) => [
        path.join(folders.shop, name),
        path.join(folders.api, name),
      ];
      const writeBoth = (name: string, contents: string) =>
        Effect.forEach(inBoth(name), (file) => write(file, contents), { discard: true });
      yield* thread.turn(1, writeBoth("first.js", "1"));
      yield* thread.turn(
        2,
        writeBoth("kept.js", "2").pipe(
          Effect.andThen(write(path.join(folders.web, "kept.js"), "2")),
        ),
      );
      yield* thread.rewind(1, undefined, false);

      yield* thread.rewind(0);
      assert.deepEqual(
        yield* Effect.forEach(
          [...inBoth("first.js"), ...inBoth("kept.js"), path.join(folders.web, "kept.js")],
          read,
        ),
        [null, null, "2", "2", "2"],
      );
    }),
  ),
);

// team-layer
it.live("undoing the message that moved to a new session hands that history over again", () =>
  withThread({ projectIsRepository: true, inProjectFolder: true }, (thread) =>
    Effect.gen(function* () {
      const now = yield* DateTime.now;
      yield* thread.turn(1, Effect.void, "session:lost");
      yield* thread.turn(2, Effect.void, "session:new");
      yield* thread.apply({
        type: "provider-thread.updated",
        payload: makeProviderThread(threadId, providerThreadId, now, {
          driver,
          providerInstanceId,
          providerSessionId: ProviderSessionId.make("provider-session:rewind"),
          nativeThreadRef: { driver, nativeId: "session:new", strength: "strong" },
        }),
      });
      yield* thread.apply({
        type: "context-handoff.updated",
        payload: {
          id: ContextHandoffId.make("handoff:rewind"),
          threadId,
          targetRunId: RunId.make("run:rewind:2"),
          fromProviderThreadIds: [providerThreadId],
          toProviderThreadId: providerThreadId,
          coveredRunOrdinals: { from: 1, to: 1 },
          strategy: "full_thread_summary",
          status: "ready",
          summaryMessageId: null,
          summaryText: "what was said",
          delivery: { nativeThreadId: "session:new", status: "inline", itemIds: [] },
          createdByProviderInstanceId: null,
          createdAt: now,
          updatedAt: now,
        },
      });

      yield* thread.rewind(1);
      assert.deepEqual(thread.rolledBackTo, ["thread_start"]);
      assert.deepEqual(
        thread.committed.flatMap((event) =>
          event.type === "context-handoff.updated" ? [event.payload.delivery?.status] : [],
        ),
        ["pending"],
      );
    }),
  ),
);
