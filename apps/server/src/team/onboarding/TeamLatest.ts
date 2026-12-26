// team-layer: "Get the latest" (team/FINISH_LINE.md row 8): newer shared team files on GitHub, and a
// fast-forward pull that never overwrites the person's work. Decisions are in teamLatest.logic.ts.
import type { ProjectId } from "@t3tools/contracts/baseSchemas";
import { TeamOnboardingError } from "@t3tools/contracts/teamOnboarding";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";

import * as ProjectService from "../../project/ProjectService.ts";
import * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";
import { unsafeTeamRoot } from "../folders.ts";
import { porcelainPaths } from "../planning/planPublish.ts";
import { gitReason, parseIncoming, pullSafety, teamUpdate } from "./teamLatest.logic.ts";
import { replaceError } from "../replaceError.ts";

const GIT_ENV = { GIT_TERMINAL_PROMPT: "0", LC_ALL: "C", GCM_INTERACTIVE: "never" };
type Latest = {
  readonly update: {
    readonly text: string;
    readonly from: string;
    readonly blocked: string | null;
  } | null;
};
const NONE: Latest = { update: null };

export class TeamLatest extends Context.Service<
  TeamLatest,
  {
    readonly check: (projectId: ProjectId) => Effect.Effect<Latest, TeamOnboardingError>;
    readonly get: (projectId: ProjectId) => Effect.Effect<Latest, TeamOnboardingError>;
  }
>()("t3/team/onboarding/TeamLatest") {}

const make = Effect.gen(function* () {
  const projects = yield* ProjectService.ProjectService;
  const git = yield* GitVcsDriver.GitVcsDriver;
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const platform = yield* HostProcess.Platform;
  const files = Effect.provideService(FileSystem.FileSystem, fs);
  const paths = Effect.provideService(Path.Path, path);
  const run = (operation: string, cwd: string, args: ReadonlyArray<string>, timeoutMs = 30_000) =>
    git
      .execute({
        operation: `TeamLatest.${operation}`,
        cwd,
        args,
        env: GIT_ENV,
        allowNonZeroExit: true,
        timeoutMs,
      })
      .pipe(Effect.mapError((error) => new TeamOnboardingError({ detail: error.message })));

  const rootOf = (projectId: ProjectId) =>
    projects.getById(projectId).pipe(
      replaceError(() => new TeamOnboardingError({ detail: "Could not read the project." })),
      Effect.map((found) => Option.map(found, (project) => project.workspaceRoot)),
    );

  /** What GitHub has that this folder doesn't, and whether pulling it in is safe. */
  const inspect = Effect.fn("TeamLatest.inspect")(function* (root: string) {
    const top = yield* run("find repo", root, ["rev-parse", "--show-toplevel"]);
    if (top.exitCode !== 0) return null;
    const repoRoot = top.stdout.trim();
    if (repoRoot === "" || (yield* unsafeTeamRoot(repoRoot).pipe(files, paths))) return null;
    const branchResult = yield* run("read branch", root, ["rev-parse", "--abbrev-ref", "HEAD"]);
    if (branchResult.exitCode !== 0) return null;
    const branch = branchResult.stdout.trim();
    if (branch === "" || branch === "HEAD") return null;
    const fetched = yield* run("fetch", root, [
      "fetch",
      "--quiet",
      "origin",
      `refs/heads/${branch}:refs/remotes/origin/${branch}`,
    ]);
    if (fetched.exitCode !== 0) return null;
    const upstream = `refs/remotes/origin/${branch}`;
    const log = yield* run("read new versions", root, [
      "-c",
      "core.quotePath=false",
      "log",
      // One entry per share: a share is a merge, and its chat's own saves mean nothing to a person.
      "--first-parent",
      "-m",
      "--format=%x1e%an%x1f%s",
      "--name-only",
      `HEAD..${upstream}`,
    ]);
    if (log.exitCode !== 0) return null;
    const commits = parseIncoming(log.stdout);
    const update = teamUpdate(commits);
    if (update === null) return null;
    const status = yield* run("read changes", root, [
      "-c",
      "core.quotePath=false",
      "status",
      "--porcelain",
      "--untracked-files=all",
    ]);
    if (status.exitCode !== 0) {
      return {
        update,
        upstream,
        safety: {
          safe: false as const,
          files: [],
          reason: "Could not verify local changes, so nothing was changed.",
        },
      };
    }
    const ahead = yield* run("count own versions", root, [
      "rev-list",
      "--count",
      `${upstream}..HEAD`,
    ]);
    if (ahead.exitCode !== 0) {
      return {
        update,
        upstream,
        safety: {
          safe: false as const,
          files: [],
          reason: "Could not verify local commits, so nothing was changed.",
        },
      };
    }
    const safety = pullSafety({
      incomingFiles: commits.flatMap((commit) => commit.files),
      unsavedFiles: porcelainPaths(status.stdout),
      ahead: Number(ahead.stdout.trim()) || 0,
      caseInsensitive: platform === "win32" || platform === "darwin",
    });
    return { update, upstream, safety };
  });

  const check = Effect.fn("TeamLatest.check")(function* (projectId: ProjectId) {
    const root = yield* rootOf(projectId);
    if (Option.isNone(root)) return NONE;
    const found = yield* inspect(root.value);
    if (found === null) return NONE;
    return {
      update: {
        ...found.update,
        blocked: found.safety.safe ? null : found.safety.reason,
      },
    };
  });

  const get = Effect.fn("TeamLatest.get")(function* (projectId: ProjectId) {
    const root = yield* rootOf(projectId);
    if (Option.isNone(root)) return NONE;
    const found = yield* inspect(root.value);
    if (found === null) return NONE;
    if (!found.safety.safe) return yield* new TeamOnboardingError({ detail: found.safety.reason });
    // A fast-forward only: Git refuses anything that would need a merge or overwrite a file.
    const merged = yield* run(
      "get the latest",
      root.value,
      ["merge", "--ff-only", found.upstream],
      60_000,
    );
    if (merged.exitCode !== 0) {
      return yield* new TeamOnboardingError({
        detail: `Nothing was changed: ${gitReason(merged.stderr)}`,
      });
    }
    return yield* check(projectId);
  });

  return TeamLatest.of({ check, get });
});

export const layer = Layer.effect(TeamLatest, make).pipe(Layer.provide(GitVcsDriver.layer));
