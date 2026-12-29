/** The file in a chat's folder that changed last, so an older picture is not taken as proof. */
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import type { LastChange } from "@t3tools/shared/checkReport";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";

import * as ThreadManagementService from "../../../orchestration-v2/ThreadManagementService.ts";
import * as ProjectService from "../../../project/ProjectService.ts";
import * as GitVcsDriver from "../../../vcs/GitVcsDriver.ts";

/** Reading more would slow a report down for a folder full of generated files. */
const MAX_FILES = 500;

/** Undefined when nothing changed or the folder has no Git: then every picture counts. */
export const lastChange = Effect.fn("check.lastChange")(
  function* (threadId: ThreadId) {
    const threads = yield* ThreadManagementService.ThreadManagementService;
    const projects = yield* ProjectService.ProjectService;
    const git = yield* GitVcsDriver.GitVcsDriver;
    const fileSystem = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const thread = yield* threads.getThreadShell(threadId);
    if (thread === null) return undefined;
    const project = Option.getOrUndefined(yield* projects.getById(thread.projectId));
    const cwd = thread.worktreePath ?? project?.workspaceRoot;
    if (cwd === undefined) return undefined;
    const { stdout } = yield* git.execute({
      operation: "check.lastChange",
      cwd,
      args: ["ls-files", "-z", "--modified", "--others", "--exclude-standard"],
    });
    const files = stdout.split("\0").filter(Boolean).slice(0, MAX_FILES);
    const changes = yield* Effect.forEach(
      files,
      (file) =>
        fileSystem.stat(path.join(cwd, file)).pipe(
          Effect.map(({ mtime }): LastChange | undefined =>
            Option.match(mtime, {
              onNone: () => undefined,
              onSome: (time) => ({ file, at: time.getTime() }),
            }),
          ),
          Effect.orElseSucceed(() => undefined),
        ),
      { concurrency: 16 },
    );
    return changes
      .filter((change) => change !== undefined)
      .toSorted((a, b) => b.at - a.at)
      .at(0);
  },
  Effect.orElseSucceed(() => undefined),
);
