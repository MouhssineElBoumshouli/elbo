// team-layer: "Share with the team" commits and pushes the plan files (team/FINISH_LINE.md row 8).
// Which files, and when it must refuse, is decided in planPublish.ts.
import { TeamPlanningError } from "@t3tools/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";
import { porcelainPaths, shareCommit, sharePaths } from "./planPublish.ts";

const GIT_ENV = { GIT_TERMINAL_PROMPT: "0", LC_ALL: "C", GCM_INTERACTIVE: "never" };

export class TeamPlanPublish extends Context.Service<
  TeamPlanPublish,
  {
    /** The files a share commits, and those that already hold the person's own changes. */
    readonly check: (
      teamRoot: string,
      files: ReadonlyArray<{ readonly path: string; readonly status: string }>,
    ) => Effect.Effect<
      { readonly paths: ReadonlyArray<string>; readonly blocked: ReadonlyArray<string> },
      TeamPlanningError
    >;
    /** Commits exactly these paths and pushes the branch. */
    readonly publish: (
      teamRoot: string,
      paths: ReadonlyArray<string>,
      message: string,
    ) => Effect.Effect<void, TeamPlanningError>;
  }
>()("t3/team/planning/TeamPlanPublish") {}

const make = Effect.gen(function* () {
  const git = yield* GitVcsDriver.GitVcsDriver;
  const run = (operation: string, cwd: string, args: ReadonlyArray<string>, timeoutMs = 60_000) =>
    git
      .execute({
        operation: `TeamPlanPublish.${operation}`,
        cwd,
        args,
        env: GIT_ENV,
        allowNonZeroExit: true,
        timeoutMs,
      })
      .pipe(Effect.mapError((error) => new TeamPlanningError({ detail: error.message })));
  const must = Effect.fn("TeamPlanPublish.must")(function* (
    what: string,
    cwd: string,
    args: ReadonlyArray<string>,
    timeoutMs?: number,
  ) {
    const out = yield* run(what, cwd, args, timeoutMs);
    if (out.exitCode !== 0) {
      return yield* new TeamPlanningError({
        detail: `The plan was saved here, but Git could not ${what}: ${out.stderr.trim().split("\n").at(-1) ?? ""}`,
      });
    }
  });

  const check = Effect.fn("TeamPlanPublish.check")(function* (
    teamRoot: string,
    files: ReadonlyArray<{ readonly path: string; readonly status: string }>,
  ) {
    const paths = sharePaths(files);
    if (paths.length === 0) return { paths, blocked: [] };
    const status = yield* run("read changes", teamRoot, [
      "-c",
      "core.quotePath=false",
      "status",
      "--porcelain",
      "--untracked-files=all",
      "--",
      ...paths,
    ]);
    if (status.exitCode !== 0) {
      return yield* new TeamPlanningError({
        detail: `Could not check local changes before sharing: ${status.stderr.trim().split("\n").at(-1) ?? ""}`,
      });
    }
    return shareCommit(paths, porcelainPaths(status.stdout));
  });

  const publish = Effect.fn("TeamPlanPublish.publish")(function* (
    teamRoot: string,
    paths: ReadonlyArray<string>,
    message: string,
  ) {
    if (paths.length > 0) {
      yield* must("add the plan files", teamRoot, ["add", "--", ...paths]);
      const staged = yield* run("check staged plan files", teamRoot, [
        "diff",
        "--cached",
        "--quiet",
        "--",
        ...paths,
      ]);
      if (staged.exitCode !== 0) {
        // `commit -- paths` commits only these paths, whatever else the person has staged.
        yield* must("save the plan files", teamRoot, ["commit", "-m", message, "--", ...paths]);
      }
    }
    yield* must("upload the plan", teamRoot, ["push", "origin", "HEAD"], 120_000);
  });

  return TeamPlanPublish.of({ check, publish });
});

export const layer = Layer.effect(TeamPlanPublish, make).pipe(Layer.provide(GitVcsDriver.layer));
