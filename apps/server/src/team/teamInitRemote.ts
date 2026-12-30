// team-layer: what `elbo team init` and "Make this a team project" can do on the project's remote,
// decided before any file is written. One implementation for the CLI and the app.
import type { TeamLogin } from "@t3tools/contracts/teamState";
import { TEAM_STATE_REF } from "@t3tools/contracts/teamState";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";

import * as GitVcsDriver from "../vcs/GitVcsDriver.ts";
import * as TeamHost from "./state/TeamHost.ts";
import * as SoloTeam from "./state/SoloTeam.ts";
import { findRepoRoot, TeamProjectRegisterError } from "./TeamProjectFiles.ts";

const GIT_ENV = { GIT_TERMINAL_PROMPT: "0", LC_ALL: "C", GCM_INTERACTIVE: "never" };

export type RemotePlan =
  | { readonly _tag: "localOnly"; readonly reason: string }
  | {
      readonly _tag: "create" | "join";
      readonly remoteUrl: string;
      readonly login: TeamLogin;
      readonly isPublic: boolean;
    };

/** The words that tell the person what to do next; the CLI and the app say it differently. */
export interface TeamRemoteWords {
  readonly noRemote: string;
  readonly publicRepo: string;
  readonly remoteTeamWithoutFile: string;
}

export const planTeamRemote = Effect.fn("planTeamRemote")(function* (input: {
  readonly repoRoot: string;
  readonly teamFileIsNew: boolean;
  readonly publicOk: boolean;
  readonly words: TeamRemoteWords;
}) {
  const git = yield* GitVcsDriver.GitVcsDriver;
  const host = yield* TeamHost.TeamHost;
  const { repoRoot, words } = input;
  const teamFileIsNew = input.teamFileIsNew;
  const localOnly = (reason: string): RemotePlan => ({ _tag: "localOnly", reason });

  return yield* Effect.gen(function* () {
    const remote = yield* git.execute({
      operation: "teamInit.remote",
      cwd: repoRoot,
      args: ["remote", "get-url", "origin"],
      allowNonZeroExit: true,
    });
    const remoteUrl = remote.exitCode === 0 ? remote.stdout.trim() : "";
    if (remoteUrl === "") {
      return localOnly(words.noRemote);
    }
    const location = TeamHost.parseTeamRemoteUrl(remoteUrl);
    const login = yield* host.login(remoteUrl, location);
    if (login.status !== "signedIn") return localOnly(login.detail.replace(/\.$/u, ""));

    let isPublic = false;
    if (location !== null) {
      const repo = `${location.owner}/${location.name}`;
      const access = yield* host.repoAccess(location);
      if (access.status === "notFound") {
        return localOnly(`the GitHub account ${login.login} cannot see ${repo}`);
      }
      if (access.status === "unavailable") {
        return localOnly(`could not check ${repo} on ${location.host}: ${access.detail}`);
      }
      if (!access.canPush) return localOnly(`${login.login} cannot push to ${repo}`);
      if (access.isPublic && !input.publicOk) {
        return yield* new TeamProjectRegisterError({ detail: words.publicRepo });
      }
      isPublic = access.isPublic;
    }

    const state = yield* git
      .execute({
        operation: "teamInit.lsRemote",
        cwd: repoRoot,
        args: ["ls-remote", "origin", TEAM_STATE_REF],
        env: GIT_ENV,
        allowNonZeroExit: true,
        timeoutMs: 20_000,
      })
      .pipe(
        // Timed out, or Git did not run: as unreachable as a failed command.
        Effect.catchTags({
          GitCommandError: (error) =>
            Effect.succeed({ exitCode: -1, stdout: "", stderr: error.detail }),
        }),
      );
    if (state.exitCode !== 0) {
      return localOnly(
        `could not reach origin (${state.stderr.trim().split("\n").at(-1) || "no answer"})`,
      );
    }
    const exists = state.stdout.trim() !== "";
    if (exists && teamFileIsNew) {
      return yield* new TeamProjectRegisterError({ detail: words.remoteTeamWithoutFile });
    }
    return {
      _tag: exists ? "join" : "create",
      remoteUrl,
      login: login.login,
      isPublic,
    } satisfies RemotePlan;
  }).pipe(
    Effect.catchTags({
      GitCommandError: (error) =>
        Effect.fail(new TeamProjectRegisterError({ detail: error.message, cause: error })),
    }),
  );
});

/** The solo team this folder (or its repo root) was used as, so its notes carry over; else undefined. */
export const soloTeamToCarry = Effect.fn("soloTeamToCarry")(function* (input: {
  readonly startDirectory: string;
  /** `<state dir>/team`, where the server keeps each team's state repo. */
  readonly stateDirectory: string;
}) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  return yield* Effect.gen(function* () {
    const repoRoot = yield* findRepoRoot(input.startDirectory);
    for (const folder of [input.startDirectory, ...Option.toArray(repoRoot)]) {
      const teamId = yield* SoloTeam.soloTeamIdOf(folder, input.stateDirectory);
      if (yield* fs.exists(path.join(input.stateDirectory, `${teamId}.git`))) return teamId;
    }
    return undefined;
  }).pipe(Effect.orElseSucceed(() => undefined));
});
