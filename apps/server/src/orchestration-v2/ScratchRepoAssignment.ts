import * as NodeOS from "node:os";
import { CommandId, ProjectId, type RunId, type ThreadId } from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2TurnItem } from "@t3tools/contracts/orchestrationV2";
import * as HostProcess from "@t3tools/shared/HostProcess";
import { latestExecutedRun } from "@t3tools/shared/orchestrationV2ThreadError";
import { normalizeProjectPathForComparison } from "@t3tools/shared/path";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Semaphore from "effect/Semaphore";
import { ServerConfig } from "../config.ts";
import { ProcessRunner } from "../processRunner.ts";
import { ManagedProjectFolders } from "../project/ManagedProjectFolders.ts";
import { ProjectEnrichmentService } from "../project/ProjectEnrichmentService.ts";
import { ProjectService } from "../project/ProjectService.ts";

import { unsetInheritedRepositoryEnv } from "../vcs/VcsProcess.ts";
import { EffectOutboxV2 } from "./EffectOutbox.ts";
import { threadHasUnfinishedWork } from "./Orchestrator.ts";
import { ProjectionStoreV2 } from "./ProjectionStore.ts";

interface Candidate {
  readonly repoRoot: string;
  readonly originName?: string | undefined;
  readonly linkedWorktree?: boolean;
}
interface DecisionInput {
  readonly isScratchProject: boolean;
  readonly topLevel: boolean;
  readonly completed: boolean;
  readonly unfinished: boolean;
  readonly scopes: ReadonlyArray<Candidate & { readonly hasCheckpointForRun: boolean }>;
  readonly receipts?: ReadonlyArray<Candidate>;
  readonly excludedRoots: readonly string[];
  readonly projects: ReadonlyArray<{ readonly id: ProjectId; readonly workspaceRoot: string }>;
}
type Decision =
  | { kind: "skip"; reason: string }
  | { kind: "match"; projectId: ProjectId; repoRoot: string }
  | { kind: "create"; repoRoot: string; title: string };

function key(root: string) {
  const normalized = normalizeProjectPathForComparison(root).replaceAll("\\", "/");
  return /^\/mnt\/[a-z](?:\/|$)/iu.test(normalized)
    ? normalized.slice(5, 6).toLowerCase() + ":" + normalized.slice(6).toLowerCase()
    : normalized;
}

export function decideScratchRepoAssignment(input: DecisionInput): Decision {
  if (!input.isScratchProject || !input.topLevel || !input.completed || input.unfinished)
    return { kind: "skip", reason: "ineligible" };
  const checkpoints = input.scopes.filter((scope) => scope.hasCheckpointForRun);
  const candidates = checkpoints.length ? checkpoints : (input.receipts ?? []);
  const excluded = ["/tmp", ...input.excludedRoots].map(key);
  const roots = new Map<string, Candidate>();
  for (const candidate of candidates) {
    const root = key(candidate.repoRoot);
    if (
      !root ||
      candidate.linkedWorktree ||
      excluded.some((dir) => root === dir || root.startsWith(dir.endsWith("/") ? dir : dir + "/"))
    )
      continue;
    roots.set(root, candidate);
  }
  const [candidate] = roots.values();
  if (!candidate || roots.size !== 1)
    return { kind: "skip", reason: candidate ? "ambiguous" : "none" };
  const { repoRoot, originName } = candidate;
  const project = input.projects.find((p) => key(p.workspaceRoot) === key(repoRoot));
  if (project) return { kind: "match", projectId: project.id, repoRoot };
  const name = originName
    ?.trim()
    .split("/")
    .at(-1)
    ?.replace(/\.git$/iu, "")
    .trim();
  return {
    kind: "create",
    repoRoot,
    title: name || normalizeProjectPathForComparison(repoRoot).split(/[\\/]/u).at(-1) || repoRoot,
  };
}

/**
 * Folders holding the absolute paths a run's file edits touched. A scratch thread's checkpoint
 * scope is the excluded scratch folder, so these are the only evidence of an outside repository.
 */
export function fileChangeDirectories(
  items: ReadonlyArray<OrchestrationV2TurnItem>,
  runId: RunId,
  path: Pick<Path.Path, "isAbsolute" | "dirname">,
): string[] {
  const dirs = new Set<string>();
  for (const item of items) {
    if (item.type !== "file_change" || item.runId !== runId) continue;
    const files = [item.fileName, ...(item.changes ?? []).flatMap((c) => [c.path, c.oldPath])];
    for (const file of files)
      if (file !== undefined && path.isAbsolute(file)) dirs.add(path.dirname(file));
  }
  return [...dirs];
}

export const verifiedRepoRoot = Effect.fn("ScratchRepoAssignment.verify")(
  function* (cwd: string) {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    if (!path.isAbsolute(cwd)) return null;
    const runner = yield* ProcessRunner;
    const result = yield* runner.run({
      command: "git",
      args: ["-C", cwd, "rev-parse", "--show-toplevel"],
      env: unsetInheritedRepositoryEnv(yield* HostProcess.Environment, yield* HostProcess.Platform),
      timeout: "5 seconds",
    });
    if (result.code !== 0 || result.timedOut) return null;
    const root = yield* fs.realPath(result.stdout.trimEnd());
    const metadata = yield* fs.stat(path.join(root, ".git"));
    return metadata.type === "Directory" ? root : null;
  },
  Effect.orElseSucceed(() => null),
);

interface Assignment {
  readonly threadId: ThreadId;
  readonly runId: RunId;
  readonly cwds: readonly string[];
}

export const makeScratchRepoAssignment = Effect.gen(function* () {
  const folders = yield* ManagedProjectFolders;
  const projections = yield* ProjectionStoreV2;
  const projects = yield* ProjectService;
  // Scheduled tasks import thread launch, which loads finalization during initialization.
  const { ThreadWorkspaceService } = yield* Effect.promise(
    () => import("../project/ThreadWorkspaceService.ts"),
  );
  const workspace = yield* ThreadWorkspaceService;
  const enrichment = yield* ProjectEnrichmentService;
  const outbox = yield* EffectOutboxV2;
  const config = yield* ServerConfig;
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const home = yield* HostProcess.HomeDirectory;
  const random = yield* SecureRandom.SecureRandom;
  const lock = yield* Semaphore.make(1);
  const runner = yield* ProcessRunner;
  const verify = (cwd: string) =>
    verifiedRepoRoot(cwd).pipe(
      Effect.provideService(FileSystem.FileSystem, fs),
      Effect.provideService(Path.Path, path),
      Effect.provideService(ProcessRunner, runner),
    );
  const canonical = (root: string) => fs.realPath(root).pipe(Effect.orElseSucceed(() => root));
  // An edit can create new folders or delete its own, so walk up to one that exists.
  const nearestDirectory = Effect.fn("ScratchRepoAssignment.nearestDirectory")(function* (
    dir: string,
  ) {
    for (let current = dir, depth = 0; depth < 8; depth++) {
      const info = yield* fs.stat(current).pipe(Effect.option);
      if (Option.isSome(info) && info.value.type === "Directory") return current;
      const parent = path.dirname(current);
      if (parent === current) return null;
      current = parent;
    }
    return null;
  });
  return Effect.fn("ScratchRepoAssignment.assign")(
    function* ({ threadId, runId, cwds }: Assignment) {
      const thread = yield* projections.getThread(threadId);
      const isScratchProject = yield* folders.isScratchProject(thread.projectId);
      if (!isScratchProject) return;
      const topLevel =
        thread.lineage.parentThreadId === null &&
        thread.lineage.relationshipToParent === null &&
        !thread.lineage.sideChat &&
        !thread.lineage.workflowStep &&
        !thread.forkedFrom &&
        !thread.delegatedFrom;
      if (!topLevel || thread.deletedAt || thread.archivedAt) return;
      const records = yield* projections.getThreadRecords(threadId, ["runs", "runtimeRequests"]);
      const latest = latestExecutedRun(records.runs);
      const completed = latest?.id === runId && latest.status === "completed";
      const unfinished = threadHasUnfinishedWork(records);
      if (!completed || unfinished) return;
      // The workspace service refuses moves until the worker acknowledges checkpoint capture.
      yield* outbox.awaitSettled(`effect:checkpoint.capture:${runId}`);
      const scratch = yield* folders.scratchRoot;
      if (Option.isNone(scratch)) return;
      const excludedRoots = yield* Effect.forEach(
        [
          scratch.value,
          config.baseDir,
          config.worktreesDir,
          path.join(home, ".elbo"),
          NodeOS.tmpdir(),
          "/tmp",
        ],
        canonical,
      );
      // Command items record no cwd, and command text is never parsed for directories.
      const { turnItems } = yield* projections.getThreadRecords(threadId, ["turnItems"], {
        turnItemRunId: runId,
      });
      const edited = yield* Effect.forEach(fileChangeDirectories(turnItems, runId, path), (dir) =>
        nearestDirectory(dir),
      );
      const dirs = [...new Set([...cwds, ...edited.flatMap((dir) => (dir ? [dir] : []))])];
      const roots = yield* Effect.forEach(dirs, verify, { concurrency: 4 });
      const scopes = roots.flatMap((repoRoot) =>
        repoRoot === null ? [] : [{ repoRoot, hasCheckpointForRun: true }],
      );
      const input = {
        isScratchProject,
        topLevel,
        completed,
        unfinished,
        excludedRoots,
        scopes,
        projects: [],
      };
      const candidate = decideScratchRepoAssignment(input);
      if (candidate.kind === "skip") return;
      const { repoRoot } = candidate;
      const identity = yield* enrichment.readRepositoryIdentity(repoRoot);
      const originName = identity?.origin?.displayName ?? identity?.name;
      const projectId = yield* lock.withPermits(1)(
        Effect.gen(function* () {
          const existing = yield* projects.getByWorkspaceRoot(repoRoot);
          if (Option.isSome(existing)) return existing.value.id;
          const known = yield* Effect.forEach(
            yield* projects.listShells(),
            (p) =>
              Effect.gen(function* () {
                return { id: p.id, workspaceRoot: yield* canonical(p.workspaceRoot) };
              }),
            { concurrency: 4 },
          );
          const decision = decideScratchRepoAssignment({
            ...input,
            scopes: [{ repoRoot, originName, hasCheckpointForRun: true }],
            projects: known,
          });
          if (decision.kind === "skip") return null;
          if (decision.kind === "match") return decision.projectId;
          const id = yield* random.uuidV4();
          const project = yield* projects.create({
            commandId: CommandId.make("scratch-assignment:" + id),
            projectId: ProjectId.make(id),
            title: decision.title,
            workspaceRoot: repoRoot,
          });
          return project.id;
        }),
      );
      if (!projectId || (yield* projections.getThread(threadId)).projectId !== thread.projectId)
        return;
      yield* workspace.moveWorkspace({ threadId, target: { type: "project", projectId } });
      yield* Effect.logInfo("ScratchRepoAssignment.moved", {
        threadId,
        runId,
        projectId,
        repoRoot,
      });
    },
    (effect, input) =>
      effect.pipe(
        Effect.catchCause((cause) =>
          Effect.logWarning("ScratchRepoAssignment.failed", {
            threadId: input.threadId,
            runId: input.runId,
            cause,
          }),
        ),
      ),
  );
});
