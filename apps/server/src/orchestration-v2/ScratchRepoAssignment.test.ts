// oxlint-disable effecttsgo/node-builtin-import -- the test needs the real Node API.
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import { ProjectId, RunId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2TurnItem } from "@t3tools/contracts/orchestrationV2";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as SecureRandom from "effect/crypto/SecureRandom";
import { ServerConfig } from "../config.ts";
import * as ProcessRunner from "../processRunner.ts";
import { ManagedProjectFolders } from "../project/ManagedProjectFolders.ts";
import { ProjectEnrichmentService } from "../project/ProjectEnrichmentService.ts";
import { ProjectService } from "../project/ProjectService.ts";
import { ThreadWorkspaceService } from "../project/ThreadWorkspaceService.ts";
import { EffectOutboxV2 } from "./EffectOutbox.ts";
import { ProjectionStoreV2 } from "./ProjectionStore.ts";
import {
  decideScratchRepoAssignment as decide,
  fileChangeDirectories,
  makeScratchRepoAssignment,
  verifiedRepoRoot,
} from "./ScratchRepoAssignment.ts";

const repoRoot = "/code/client";
const scope = { repoRoot, hasCheckpointForRun: true };
const input = {
  isScratchProject: true,
  topLevel: true,
  completed: true,
  unfinished: false,
  scopes: [scope],
  projects: [],
  excludedRoots: ["/scratch", "/worktrees", "/home/dev/.elbo", "/custom/base", "/var/tmp"],
};
it.each([
  { isScratchProject: false },
  { topLevel: false },
  { completed: false },
  { unfinished: true },
])("skips ineligible threads %o", (change) => {
  assert.deepEqual(decide({ ...input, ...change }), { kind: "skip", reason: "ineligible" });
});
it.each([
  "/tmp/x",
  "/scratch/x",
  "/worktrees/x",
  "/home/dev/.elbo/x",
  "/custom/base/x",
  "/var/tmp/x",
])("excludes %s", (root) => {
  assert.deepEqual(decide({ ...input, scopes: [{ ...scope, repoRoot: root }] }), {
    kind: "skip",
    reason: "none",
  });
});
it("ignores linked checkouts and untouched scopes", () => {
  assert.deepEqual(
    decide({
      ...input,
      scopes: [
        { ...scope, linkedWorktree: true },
        { ...scope, hasCheckpointForRun: false },
      ],
    }),
    { kind: "skip", reason: "none" },
  );
});
it("refuses multiple distinct roots", () => {
  assert.deepEqual(decide({ ...input, scopes: [scope, { ...scope, repoRoot: "/code/server" }] }), {
    kind: "skip",
    reason: "ambiguous",
  });
});
it("uses the origin name and preserves folder names without a remote", () => {
  assert.deepEqual(decide({ ...input, scopes: [{ ...scope, originName: "team/Frontend.git" }] }), {
    kind: "create",
    title: "Frontend",
    repoRoot,
  });
  assert.deepEqual(decide(input), { kind: "create", title: "client", repoRoot });
});
it("matches Windows and mounted drive aliases once", () => {
  const id = ProjectId.make("existing");
  assert.deepEqual(
    decide({
      ...input,
      projects: [{ id, workspaceRoot: "C:\\Code\\Client" }],
      scopes: [
        { ...scope, repoRoot: "c:/code/client/" },
        { ...scope, repoRoot: "/mnt/c/code/CLIENT" },
      ],
    }),
    { kind: "match", projectId: id, repoRoot: "/mnt/c/code/CLIENT" },
  );
});
it("keeps Linux case and directory boundaries", () => {
  assert.equal(decide({ ...input, scopes: [{ ...scope, repoRoot: "/tmp2/code" }] }).kind, "create");
  assert.equal(
    decide({ ...input, projects: [{ id: ProjectId.make("other"), workspaceRoot: "/code/Client" }] })
      .kind,
    "create",
  );
});
it("uses verified receipts only without checkpoint evidence", () => {
  const receipts = [{ repoRoot: "/code/other" }];
  assert.equal(decide({ ...input, receipts, scopes: [] }).kind, "create");
  assert.deepEqual(decide({ ...input, receipts }), decide(input));
});
const runId = RunId.make("run-1");
const fileChange = (fileName: string, extra: object = {}, run: RunId | null = runId) =>
  ({ type: "file_change", runId: run, fileName, ...extra }) as unknown as OrchestrationV2TurnItem;
it("collects folders of absolute edited paths from this run only", () => {
  const items = [
    fileChange("/code/app/src/a.ts", {
      changes: [{ operation: "rename", path: "/code/app/lib/b.ts", oldPath: "/code/app/c.ts" }],
    }),
    fileChange("relative/d.ts"),
    fileChange("/code/other/e.ts", {}, RunId.make("run-0")),
  ];
  assert.deepEqual(fileChangeDirectories(items, runId, NodePath.posix), [
    "/code/app/src",
    "/code/app/lib",
    "/code/app",
  ]);
});

const gitIn = Effect.fn(function* (cwd: string, ...args: string[]) {
  const runner = yield* ProcessRunner.ProcessRunner;
  const result = yield* runner.run({ command: "git", cwd, args });
  assert.equal(result.code, 0, result.stderr);
});
type ProjectCreateInput = Parameters<ProjectService["Service"]["create"]>[0];
const nodeLayer = ProcessRunner.layer.pipe(Layer.provideMerge(NodeServices.layer));

it.effect("moves a scratch thread into the outside repo its run edited", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const base = yield* fs.makeTempDirectoryScoped();
    const scratch = path.join(base, "scratch");
    // Temp folders are excluded roots, so the outside repository lives under home.
    const home = yield* fs.makeTempDirectoryScoped({ directory: NodeOS.homedir() });
    const repo = path.join(home, "external-repo");
    yield* fs.makeDirectory(path.join(scratch, "thread"), { recursive: true });
    yield* fs.makeDirectory(repo);
    yield* gitIn(repo, "init", "-q");
    const threadId = ThreadId.make("scratch-thread");
    const scratchProject = ProjectId.make("scratch");
    const created: ProjectCreateInput[] = [];
    const moved: unknown[] = [];
    const assign = yield* makeScratchRepoAssignment.pipe(
      Effect.provide(
        Layer.mergeAll(
          Layer.mock(ManagedProjectFolders)({
            isScratchProject: (id) => Effect.succeed(id === scratchProject),
            scratchRoot: Effect.succeedSome(scratch),
            namedProjectsRoot: path.join(base, "projects"),
          }),
          Layer.mock(ProjectionStoreV2)({
            getThread: () =>
              Effect.succeed({
                id: threadId,
                projectId: scratchProject,
                lineage: {
                  parentThreadId: null,
                  relationshipToParent: null,
                  sideChat: false,
                  workflowStep: null,
                },
                forkedFrom: null,
                delegatedFrom: null,
                deletedAt: null,
                archivedAt: null,
              } as never),
            getThreadRecords: ((_: ThreadId, fields: ReadonlyArray<string>) =>
              Effect.succeed(
                fields.includes("turnItems")
                  ? { turnItems: [fileChange(path.join(repo, "src", "foo.ts"))] }
                  : {
                      runs: [{ id: runId, status: "completed", startedAt: null }],
                      runtimeRequests: [],
                    },
              )) as never,
          }),
          Layer.mock(ProjectService)({
            getByWorkspaceRoot: () => Effect.succeedNone,
            listShells: () => Effect.succeed([]),
            create: (input: ProjectCreateInput) =>
              Effect.sync(() => {
                created.push(input);
                return { id: input.projectId } as never;
              }),
          } as never),
          Layer.mock(ThreadWorkspaceService)({
            moveWorkspace: (input) =>
              Effect.sync(() => {
                moved.push(input);
              }) as never,
          }),
          Layer.mock(ProjectEnrichmentService)({
            readRepositoryIdentity: () => Effect.succeed(null),
          }),
          Layer.mock(EffectOutboxV2)({ awaitSettled: () => Effect.void }),
          Layer.mock(ServerConfig)({
            baseDir: path.join(base, "base"),
            worktreesDir: path.join(base, "worktrees"),
          } as never),
          SecureRandom.layerWebCrypto,
        ),
      ),
    );
    // The only checkpoint scope is the excluded scratch folder; the edit is the evidence.
    yield* assign({ threadId, runId, cwds: [path.join(scratch, "thread")] });
    assert.lengthOf(created, 1);
    assert.equal(created[0]?.title, "external-repo");
    assert.equal(created[0]?.workspaceRoot, yield* fs.realPath(repo));
    assert.deepEqual(moved, [
      { threadId, target: { type: "project", projectId: created[0]?.projectId } },
    ]);
  }).pipe(Effect.provide(nodeLayer)),
);

it.effect("finds the real root from a nested folder and rejects a linked Git worktree", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const runner = yield* ProcessRunner.ProcessRunner;
    const cwd = yield* fs.makeTempDirectoryScoped();
    const git = Effect.fn(function* (...args: string[]) {
      const result = yield* runner.run({ command: "git", cwd, args });
      assert.equal(result.code, 0, result.stderr);
    });
    yield* git("init", "repo");
    yield* git(
      "-C",
      "repo",
      "-c",
      "user.name=Tester",
      "-c",
      "user.email=test@example.com",
      "-c",
      "commit.gpgsign=false",
      "commit",
      "--allow-empty",
      "-m",
      "initial",
    );
    yield* git("-C", "repo", "worktree", "add", "--detach", "../linked");
    const repo = path.join(cwd, "repo");
    const nested = path.join(repo, "nested");
    yield* fs.makeDirectory(nested);
    assert.equal(yield* verifiedRepoRoot(nested), yield* fs.realPath(repo));
    assert.isNull(yield* verifiedRepoRoot(path.join(cwd, "linked")));
    assert.isNull(yield* verifiedRepoRoot(cwd));
  }).pipe(Effect.provide(ProcessRunner.layer.pipe(Layer.provideMerge(NodeServices.layer)))),
);
