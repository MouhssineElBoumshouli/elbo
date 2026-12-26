// team-layer: who edited files in a chat's folder while the messages being undone ran.
import type { RunId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type {
  OrchestrationV2AppThread,
  OrchestrationV2Checkpoint,
  OrchestrationV2Run,
  OrchestrationV2ThreadShell,
} from "@t3tools/contracts/orchestrationV2";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import type * as Path from "effect/Path";

import type { ProjectionStoreV2 } from "../../orchestration-v2/ProjectionStore.ts";
import type * as ProjectStore from "../../orchestration-v2/ProjectStore.ts";
import type { FolderActivity } from "./ownFiles.ts";

interface Window {
  readonly from: number;
  readonly to: number;
}

/** From the saved point the undo goes back to, until the last undone message ended. */
export function undoneWindow(
  before: Pick<OrchestrationV2Checkpoint, "capturedAt">,
  runs: ReadonlyArray<Pick<OrchestrationV2Run, "requestedAt" | "completedAt">>,
): Window {
  const ends = runs.map((run) =>
    run.completedAt === null ? Infinity : DateTime.toEpochMillis(run.completedAt),
  );
  return {
    // The point before a chat's first message is recorded only when that message ends.
    from: Math.min(
      DateTime.toEpochMillis(before.capturedAt),
      ...runs.map((run) => DateTime.toEpochMillis(run.requestedAt)),
    ),
    to: Math.max(...ends),
  };
}

const ranDuring = (
  run: Pick<OrchestrationV2Run, "requestedAt" | "completedAt">,
  window: Window,
): boolean =>
  DateTime.toEpochMillis(run.requestedAt) <= window.to &&
  (run.completedAt === null || DateTime.toEpochMillis(run.completedAt) >= window.from);

export const readFolderActivity = Effect.fn("TeamUndo.readFolderActivity")(function* (
  services: {
    readonly projections: ProjectionStoreV2["Service"];
    readonly projects: ProjectStore.ProjectStoreV2["Service"];
    readonly path: Path.Path;
  },
  input: {
    readonly thread: Pick<OrchestrationV2AppThread, "id">;
    readonly cwd: string;
    readonly window: Window;
    readonly runIds: ReadonlyArray<RunId>;
  },
) {
  const { projections, projects, path } = services;
  const { cwd, window } = input;
  const inside = (parent: string, child: string) => {
    const relative = path.relative(parent, child);
    return relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
  };
  const editedIn = Effect.fnUntraced(function* (
    threadId: ThreadId,
    folder: string,
    runIds: ReadonlyArray<RunId>,
  ) {
    if (runIds.length === 0) return [];
    const { turnItems } = yield* projections.getThreadRecords(threadId, ["turnItems"], {
      turnItemTypes: ["file_change"],
      turnItemRunIds: runIds,
    });
    return turnItems.flatMap((item) => {
      if (item.type !== "file_change") return [];
      const names = item.changes?.flatMap((change) => [change.path, change.oldPath ?? change.path]);
      return (names ?? [item.fileName])
        .map((name) => path.resolve(folder, name))
        .filter((file) => inside(cwd, file))
        .map((file) => path.relative(cwd, file).replaceAll("\\", "/"));
    });
  });

  const snapshot = yield* projections.getShellSnapshot();
  const shells = new Map<ThreadId, OrchestrationV2ThreadShell>(
    [...snapshot.threads, ...snapshot.archivedThreads].map((shell) => [shell.id, shell]),
  );
  const isHelper = (shell: OrchestrationV2ThreadShell) => {
    const seen = new Set<ThreadId>();
    let current: OrchestrationV2ThreadShell | undefined = shell;
    while (current?.lineage.relationshipToParent === "subagent" && !seen.has(current.id)) {
      seen.add(current.id);
      const parentId: ThreadId | null = current.lineage.parentThreadId;
      if (parentId === input.thread.id) return true;
      current = parentId === null ? undefined : shells.get(parentId);
    }
    return false;
  };

  const mine = [...(yield* editedIn(input.thread.id, cwd, input.runIds))];
  const others: string[] = [];
  let othersWorked = false;
  for (const shell of shells.values()) {
    if (shell.id === input.thread.id || shell.deletedAt !== null) continue;
    if (DateTime.toEpochMillis(shell.updatedAt) < window.from) continue;
    const folder =
      shell.worktreePath ??
      Option.getOrUndefined(yield* projects.get(shell.projectId))?.workspaceRoot;
    if (folder === undefined || !(inside(cwd, folder) || inside(folder, cwd))) continue;
    const { runs } = yield* projections.getThreadRecords(shell.id, ["runs"]);
    const during = runs.filter((run) => ranDuring(run, window)).map((run) => run.id);
    if (during.length === 0) continue;
    const edited = yield* editedIn(shell.id, folder, during);
    if (isHelper(shell)) mine.push(...edited);
    else {
      othersWorked = true;
      others.push(...edited);
    }
  }
  return {
    mine: [...new Set(mine)],
    others: [...new Set(others)],
    othersWorked,
  } satisfies FolderActivity;
});
