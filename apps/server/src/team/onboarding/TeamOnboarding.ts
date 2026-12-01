// team-layer: the team flow without a terminal (team/FINISH_LINE.md row 8). "Make this a team
// project" runs the steps of `elbo team init` (shared in ../teamInitRemote.ts) through the server's
// own TeamService; "Join a team" accepts an invite and downloads the repo.
import {
  type ProjectId,
  type TeamInviteInput,
  type TeamJoinInput,
  TeamOnboardingError,
} from "@t3tools/contracts";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Context from "effect/Context";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";

import * as ServerConfig from "../../config.ts";
import * as ProjectService from "../../project/ProjectService.ts";
import * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";
import { elboProjectsRoot } from "../newProjectFolder.ts";
import * as TeamHost from "../state/TeamHost.ts";
import { findTeamFile, initTeamProject } from "../TeamProjectFiles.ts";
import { planTeamRemote, type RemotePlan, soloTeamToCarry } from "../teamInitRemote.ts";
import { TeamService } from "../TeamService.ts";
import * as TeamGitHub from "./TeamGitHub.ts";
import {
  freeFolderName,
  inviteAnswer,
  makeTeamPlan,
  parseRepoInput,
} from "./teamOnboarding.logic.ts";

const GIT_ENV = { GIT_TERMINAL_PROMPT: "0", LC_ALL: "C", GCM_INTERACTIVE: "never" };

const APP_WORDS = {
  noRemote: "this project has no GitHub repo yet",
  publicRepo:
    "This repo is public, so the team's notes and tasks would be public too. Make it private on GitHub, then try again.",
  remoteTeamWithoutFile:
    "This repo already has a team, but this folder doesn't have its .team/ folder. Use Join a team to download it instead.",
};

const fail = (detail: string) => new TeamOnboardingError({ detail });
const words = (error: { readonly message: string }) => fail(error.message);

export class TeamOnboarding extends Context.Service<
  TeamOnboarding,
  {
    readonly previewMake: (projectId: ProjectId) => Effect.Effect<
      | { readonly _tag: "blocked"; readonly reason: string }
      | {
          readonly _tag: "ready";
          readonly steps: ReadonlyArray<string>;
          readonly createRepo: string | null;
        },
      TeamOnboardingError
    >;
    readonly make: (
      projectId: ProjectId,
    ) => Effect.Effect<{ readonly teamName: string; readonly repo: string }, TeamOnboardingError>;
    readonly invite: (
      input: TeamInviteInput,
    ) => Effect.Effect<{ readonly ok: boolean; readonly text: string }, TeamOnboardingError>;
    readonly joinable: Effect.Effect<
      {
        readonly problem: string | null;
        readonly invites: ReadonlyArray<{
          readonly id: number;
          readonly repo: string;
          readonly from: string | null;
        }>;
        readonly repos: ReadonlyArray<{ readonly repo: string; readonly pushedAt: string | null }>;
      },
      TeamOnboardingError
    >;
    readonly join: (
      input: TeamJoinInput,
    ) => Effect.Effect<
      { readonly workspaceRoot: string; readonly title: string },
      TeamOnboardingError
    >;
  }
>()("t3/team/onboarding/TeamOnboarding") {}

const make = Effect.gen(function* () {
  const projects = yield* ProjectService.ProjectService;
  const git = yield* GitVcsDriver.GitVcsDriver;
  const host = yield* TeamHost.TeamHost;
  const github = yield* TeamGitHub.TeamGitHub;
  const teams = yield* TeamService;
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const config = yield* ServerConfig.ServerConfig;
  const home = yield* HostProcess.HomeDirectory;
  const platform = yield* HostProcess.Platform;
  const random = yield* SecureRandom.SecureRandom;
  const files = Effect.provideService(FileSystem.FileSystem, fs);
  const paths = Effect.provideService(Path.Path, path);

  const run = (operation: string, cwd: string, args: ReadonlyArray<string>, timeoutMs = 60_000) =>
    git
      .execute({
        operation: `TeamOnboarding.${operation}`,
        cwd,
        args,
        env: GIT_ENV,
        allowNonZeroExit: true,
        timeoutMs,
      })
      .pipe(Effect.mapError(words));
  const must = Effect.fn("TeamOnboarding.must")(function* (
    operation: string,
    cwd: string,
    args: ReadonlyArray<string>,
    timeoutMs?: number,
  ) {
    const out = yield* run(operation, cwd, args, timeoutMs);
    if (out.exitCode !== 0) {
      return yield* fail(
        `Git could not ${operation}: ${out.stderr.trim().split("\n").at(-1) ?? ""}`,
      );
    }
    return out.stdout.trim();
  });

  const rootOf = (projectId: ProjectId) =>
    projects.getById(projectId).pipe(
      Effect.mapError(() => fail("Could not read the project.")),
      Effect.flatMap((found) =>
        Option.isSome(found)
          ? Effect.succeed(found.value.workspaceRoot)
          : Effect.fail(fail("This project was not found.")),
      ),
    );

  const factsOf = Effect.fn("TeamOnboarding.facts")(function* (root: string) {
    const top = yield* run("find the repo", root, ["rev-parse", "--show-toplevel"]);
    const isRepo = top.exitCode === 0;
    const repoRoot = isRepo ? top.stdout.trim() : root;
    const head = isRepo
      ? yield* run("read HEAD", repoRoot, ["rev-parse", "--verify", "HEAD"])
      : null;
    const remote = isRepo
      ? yield* run("read origin", repoRoot, ["remote", "get-url", "origin"])
      : null;
    const status = isRepo ? yield* run("read changes", repoRoot, ["status", "--porcelain"]) : null;
    return {
      repoRoot,
      facts: {
        isRepo,
        hasCommits: head?.exitCode === 0,
        remoteUrl: remote?.exitCode === 0 ? remote.stdout.trim() || null : null,
        login: yield* github.viewer,
        folderName: path.basename(repoRoot),
        unsavedFiles:
          status === null ? 0 : status.stdout.split("\n").filter((line) => line.trim()).length,
      },
    };
  });

  const previewMake = Effect.fn("TeamOnboarding.previewMake")(function* (projectId: ProjectId) {
    const { facts } = yield* factsOf(yield* rootOf(projectId));
    const plan = makeTeamPlan(facts);
    return plan._tag === "blocked"
      ? plan
      : {
          _tag: "ready" as const,
          steps: plan.steps,
          createRepo:
            plan.createRepo === null ? null : `${plan.createRepo.owner}/${plan.createRepo.name}`,
        };
  });

  /** Commits need a name; a new computer may have none, so the GitHub login stands in, in this repo only. */
  const ensureIdentity = Effect.fn("TeamOnboarding.ensureIdentity")(function* (
    repoRoot: string,
    login: string | null,
  ) {
    const email = yield* run("read your name", repoRoot, ["config", "user.email"]);
    if (email.stdout.trim() !== "") return;
    const name = login ?? "Elbo user";
    yield* must("set your name", repoRoot, ["config", "user.name", name]);
    yield* must("set your email", repoRoot, [
      "config",
      "user.email",
      `${name}@users.noreply.github.com`,
    ]);
  });

  const makeTeam = Effect.fn("TeamOnboarding.make")(function* (projectId: ProjectId) {
    const root = yield* rootOf(projectId);
    const { facts } = yield* factsOf(root);
    const plan = makeTeamPlan(facts);
    if (plan._tag === "blocked") return yield* fail(plan.reason);
    if (!facts.isRepo) yield* must("start Git", root, ["init", "-b", "main"]);
    const repoRoot = facts.isRepo ? (yield* factsOf(root)).repoRoot : root;
    yield* ensureIdentity(repoRoot, facts.login);
    if (!facts.hasCommits) {
      yield* must("add the files", repoRoot, ["add", "-A"]);
      yield* must("save the first version", repoRoot, [
        "commit",
        "--allow-empty",
        "-m",
        "First version",
      ]);
    }
    if (plan.createRepo !== null) {
      yield* github
        .createPrivateRepo({ name: plan.createRepo.name, root: repoRoot })
        .pipe(Effect.mapError(words));
    }

    let remote: RemotePlan = { _tag: "localOnly", reason: "not checked" };
    const result = yield* initTeamProject({
      startDirectory: repoRoot,
      teamId: yield* soloTeamToCarry({
        startDirectory: repoRoot,
        stateDirectory: path.join(config.stateDir, "team"),
      }).pipe(files, paths),
      register: ({ repoRoot: checkout, created }) =>
        planTeamRemote({
          repoRoot: checkout,
          teamFileIsNew: created,
          publicOk: false,
          words: APP_WORDS,
        }).pipe(
          Effect.provideService(GitVcsDriver.GitVcsDriver, git),
          Effect.provideService(TeamHost.TeamHost, host),
          Effect.map((planned) => {
            remote = planned;
          }),
        ),
    }).pipe(
      files,
      paths,
      Effect.provideService(SecureRandom.SecureRandom, random),
      Effect.mapError(words),
    );
    // Set by `register` above; TypeScript cannot see a write made inside the callback.
    const planned = remote as RemotePlan;
    if (planned._tag === "localOnly") {
      return yield* fail(`The team was not started: ${planned.reason}.`);
    }

    // Only .team/ goes into this version; the person's other changes stay as they are.
    yield* must("add .team/", result.repoRoot, ["add", "--", ".team"]);
    const staged = yield* run("check .team/", result.repoRoot, [
      "diff",
      "--cached",
      "--quiet",
      "--",
      ".team",
    ]);
    if (staged.exitCode !== 0) {
      yield* must("save .team/", result.repoRoot, [
        "commit",
        "-m",
        `Set up team ${result.teamFile.name}`,
        "--",
        ".team",
      ]);
    }
    yield* must("upload .team/", result.repoRoot, ["push", "-u", "origin", "HEAD"], 120_000);

    const opened = yield* teams
      .ensureTeam({ teamFile: result.teamFile, checkout: result.repoRoot })
      .pipe(Effect.mapError(words));
    if (opened.membership.status !== "member") {
      return yield* fail(
        `The team was set up, but this computer could not join it (${opened.membership.status}).`,
      );
    }
    return { teamName: result.teamFile.name, repo: planned.remoteUrl };
  });

  const invite = Effect.fn("TeamOnboarding.invite")(function* (input: TeamInviteInput) {
    const root = yield* rootOf(input.projectId);
    const remote = yield* run("read origin", root, ["remote", "get-url", "origin"]);
    const repo = parseRepoInput(remote.stdout);
    if (remote.exitCode !== 0 || repo === null) {
      return yield* fail("This project has no GitHub repo to invite people to.");
    }
    const login = input.login.trim().replace(/^@/u, "");
    const status = yield* github.invite(repo, login).pipe(Effect.mapError(words));
    return inviteAnswer(status, login);
  });

  const joinable = Effect.gen(function* () {
    if ((yield* github.viewer) === null) {
      return {
        problem: "Sign in to GitHub first: open Setup and click Sign in on the GitHub CLI row.",
        invites: [],
        repos: [],
      };
    }
    const [invites, repos] = yield* Effect.all([github.invitations, github.sharedRepos], {
      concurrency: 2,
    }).pipe(Effect.mapError(words));
    return { problem: null, invites, repos };
  });

  const join = Effect.fn("TeamOnboarding.join")(function* (input: TeamJoinInput) {
    const repo = parseRepoInput(input.repo);
    if (repo === null) {
      return yield* fail(
        "That is not a GitHub repo link. It looks like https://github.com/owner/name.",
      );
    }
    if (input.invitationId !== null) {
      yield* github.acceptInvitation(input.invitationId).pipe(Effect.mapError(words));
    }
    const parent = elboProjectsRoot(home, platform, path);
    yield* fs.makeDirectory(parent, { recursive: true }).pipe(Effect.mapError(words));
    const taken = yield* fs.readDirectory(parent).pipe(Effect.orElseSucceed(() => []));
    const folder = path.join(parent, freeFolderName(repo.name, taken));
    yield* github.clone(repo, folder).pipe(Effect.mapError(words));
    // Open the team now, so the project shows as a team at once, not after the next project check.
    const found = yield* findTeamFile(folder).pipe(
      files,
      paths,
      Effect.orElseSucceed(() => Option.none()),
    );
    if (Option.isSome(found)) {
      yield* teams
        .openTeam({ teamFile: found.value.teamFile, checkout: found.value.teamRoot })
        .pipe(Effect.ignore);
    }
    return { workspaceRoot: folder, title: repo.name };
  });

  return TeamOnboarding.of({ previewMake, make: makeTeam, invite, joinable, join });
});

export const layer = Layer.effect(TeamOnboarding, make).pipe(
  Layer.provide(Layer.mergeAll(TeamGitHub.layer, TeamHost.layer, GitVcsDriver.layer)),
);
