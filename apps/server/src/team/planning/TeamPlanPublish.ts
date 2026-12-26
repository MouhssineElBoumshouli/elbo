// team-layer: "Share with the team" commits and pushes the plan files (team/FINISH_LINE.md row 8).
// Which files, and when it must refuse, is decided in planPublish.ts.
import { TeamPlanningError } from "@t3tools/contracts/teamPlanning";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";
import { QUIET_GIT_ENV } from "../quietGit.ts";
import { readPush } from "../share/shareRules.ts";
import { porcelainPaths, shareCommit, sharePaths } from "./planPublish.ts";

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

export const make = Effect.gen(function* () {
  const git = yield* GitVcsDriver.GitVcsDriver;
  const run = (operation: string, cwd: string, args: ReadonlyArray<string>, timeoutMs = 60_000) =>
    git
      .execute({
        operation: `TeamPlanPublish.${operation}`,
        cwd,
        args,
        env: QUIET_GIT_ENV,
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
        detail: `The plan was not shared: Git could not ${what}: ${out.stderr.trim().split("\n").at(-1) ?? ""}`,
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

  /**
   * The plan files as they were before this save, so the next try writes and sends them again.
   * `check` found them without changes of the person's own, so the last version is what was there.
   */
  const putBack = Effect.fn("TeamPlanPublish.putBack")(function* (
    teamRoot: string,
    paths: ReadonlyArray<string>,
  ) {
    const git = (...args: ReadonlyArray<string>) =>
      run("put back", teamRoot, ["--literal-pathspecs", ...args]);
    yield* git("reset", "-q", "--", ...paths);
    const known = yield* git("ls-tree", "-r", "--name-only", "-z", "HEAD", "--", ...paths);
    const before = known.stdout.split("\0").filter((path) => path !== "");
    if (before.length > 0) yield* git("checkout", "-q", "HEAD", "--", ...before);
    const added = paths.filter((path) => !before.includes(path));
    if (added.length > 0) yield* git("clean", "-fq", "--", ...added);
  });

  const commit = Effect.fn("TeamPlanPublish.commit")(function* (
    teamRoot: string,
    paths: ReadonlyArray<string>,
    message: string,
  ) {
    yield* must("add the plan files", teamRoot, ["add", "--", ...paths]);
    const staged = yield* run("check staged plan files", teamRoot, [
      "diff",
      "--cached",
      "--quiet",
      "--",
      ...paths,
    ]);
    if (staged.exitCode === 0) return;
    // `commit -- paths` commits only these paths, whatever else the person has staged.
    yield* must("save the plan files", teamRoot, ["commit", "-m", message, "--", ...paths]);
  });

  const head = (teamRoot: string) =>
    run("read the version", teamRoot, ["rev-parse", "--verify", "-q", "HEAD"]).pipe(
      Effect.map((out) => out.stdout.trim()),
    );

  /**
   * Undoes the commit of a plan that never reached the team, so the next try sends it again. Left
   * in place, the plan would count as saved here while no teammate ever gets it.
   */
  const takeBack = Effect.fn("TeamPlanPublish.takeBack")(function* (
    teamRoot: string,
    before: string,
    paths: ReadonlyArray<string>,
  ) {
    if (before === "" || (yield* head(teamRoot)) === before) return;
    yield* run("take back", teamRoot, ["reset", "-q", "--soft", before]);
    yield* putBack(teamRoot, paths);
  });

  const push = (teamRoot: string) =>
    run("upload", teamRoot, ["push", "origin", "HEAD"], 120_000).pipe(Effect.map(readPush));

  /** Pushes the branch; when teammates shared since, their work is brought in first. */
  const upload = Effect.fn("TeamPlanPublish.upload")(function* (teamRoot: string) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const answer = yield* push(teamRoot);
      if (answer._tag === "Pushed") return;
      if (answer._tag === "NotAllowed") {
        return yield* new TeamPlanningError({
          detail:
            "The plan was not shared: this project does not let you change it directly. Ask its owner for access.",
        });
      }
      if (answer._tag === "Failed") {
        return yield* new TeamPlanningError({
          detail: `The plan was not shared: ${answer.detail}`,
        });
      }
      const branch = (yield* run("read the branch", teamRoot, ["branch", "--show-current"])).stdout;
      yield* must("get the team's latest work", teamRoot, ["fetch", "-q", "origin", branch.trim()]);
      const joined = yield* run("combine", teamRoot, [
        "merge",
        "-q",
        "--no-edit",
        "--no-verify",
        "FETCH_HEAD",
      ]);
      if (joined.exitCode !== 0) {
        yield* run("stop combining", teamRoot, ["merge", "--abort"]);
        return yield* new TeamPlanningError({
          detail:
            "The plan was not shared: your teammates shared changes to files you also changed in the project folder. Share or undo your own changes there, then save the plan again.",
        });
      }
    }
    return yield* new TeamPlanningError({
      detail: "The plan was not shared: teammates are sharing right now. Try again in a moment.",
    });
  });

  const publish = Effect.fn("TeamPlanPublish.publish")(function* (
    teamRoot: string,
    paths: ReadonlyArray<string>,
    message: string,
  ) {
    const before = yield* head(teamRoot);
    if (paths.length > 0) {
      yield* commit(teamRoot, paths, message).pipe(
        Effect.onError(() => putBack(teamRoot, paths).pipe(Effect.ignore)),
      );
    }
    yield* upload(teamRoot).pipe(
      Effect.onError(() => takeBack(teamRoot, before, paths).pipe(Effect.ignore)),
    );
  });

  return TeamPlanPublish.of({ check, publish });
});

export const layer = Layer.effect(TeamPlanPublish, make).pipe(Layer.provide(GitVcsDriver.layer));
