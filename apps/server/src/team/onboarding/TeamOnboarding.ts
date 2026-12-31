// team-layer: the team flow without a terminal (team/FINISH_LINE.md row 8). "Make this a team
// project" runs the steps of `elbo team init` (shared in ../teamInitRemote.ts) through the server's
// own TeamService; "Join a team" accepts an invite and downloads the repo.
import type { ProjectId } from "@t3tools/contracts/baseSchemas";
import {
  type TeamInviteInput,
  type TeamJoinInput,
  TeamOnboardingError,
} from "@t3tools/contracts/teamOnboarding";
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
import { folderKey, realFolder, unsafeTeamRoot } from "../folders.ts";
import { elboProjectsRoot } from "../newProjectFolder.ts";
import { secretsBeforeFirstVersion, secretsInVersions, NOT_UPLOADED } from "../share/newSecrets.ts";
import * as TeamHost from "../state/TeamHost.ts";
import { findTeamFile, initTeamProject, TeamProjectRegisterError } from "../TeamProjectFiles.ts";
import { planTeamRemote, type RemotePlan, soloTeamToCarry } from "../teamInitRemote.ts";
import { TeamService } from "../TeamService.ts";
import * as TeamGitHub from "./TeamGitHub.ts";
import {
  freeFolderName,
  inviteAnswer,
  validLogin,
  makeTeamPlan,
  parseRepoInput,
  type RepoRef,
  SIGN_IN_FIRST,
  teamSecretWords,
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
      | { readonly _tag: "blocked"; readonly reason: string; readonly needsSignIn?: boolean }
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
    const exists = yield* fs.exists(root).pipe(Effect.orElseSucceed(() => false));
    if (!exists) {
      return yield* fail(
        "This project folder no longer exists on disk. Switch to another project or re-add the folder.",
      );
    }
    const resolvedRoot = yield* realFolder(root).pipe(files, paths);
    const resolvedScratch = yield* realFolder(path.join(config.baseDir, "scratch")).pipe(
      files,
      paths,
    );
    const rootKey = folderKey(resolvedRoot, platform);
    const scratchKey = folderKey(resolvedScratch, platform);
    if (
      rootKey === scratchKey ||
      rootKey.startsWith(`${scratchKey}${platform === "win32" ? "\\" : "/"}`)
    ) {
      return yield* fail(
        'Pick a real project folder first. "No project" is your temporary scratch folder and cannot be shared as a team repo.',
      );
    }
    if (yield* unsafeTeamRoot(root).pipe(files, paths)) {
      return yield* fail(
        "Choose a project folder with its own Git repository outside the home or drive root.",
      );
    }
    const top = yield* run("find the repo", root, ["rev-parse", "--show-toplevel"]);
    const topRoot = top.exitCode === 0 ? top.stdout.trim() : null;
    // A plain folder below a stray ~/.git or drive-root repo should initialize its own Git repo
    // inside `root` instead of adopting or refusing on ~/.git.
    const isRepo =
      topRoot !== null && topRoot !== "" && !(yield* unsafeTeamRoot(topRoot).pipe(files, paths));
    const repoRoot = isRepo ? topRoot : root;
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
        insideBiggerRepo:
          folderKey(yield* realFolder(repoRoot).pipe(files, paths), platform) !== rootKey,
        unsavedFiles:
          status === null ? 0 : status.stdout.split("\n").filter((line) => line.trim()).length,
      },
    };
  });

  const previewMake = Effect.fn("TeamOnboarding.previewMake")(function* (projectId: ProjectId) {
    const root = yield* rootOf(projectId);
    const checked = yield* factsOf(root).pipe(
      Effect.map((found) => ({ ok: true as const, found })),
      Effect.catchTag("TeamOnboardingError", (error) =>
        Effect.succeed({ ok: false as const, reason: error.detail }),
      ),
    );
    if (!checked.ok) {
      return { _tag: "blocked" as const, reason: checked.reason };
    }
    const plan = makeTeamPlan(checked.found.facts);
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
    const currentName = yield* run("read your name", repoRoot, ["config", "user.name"]);
    const currentEmail = yield* run("read your email", repoRoot, ["config", "user.email"]);
    const fallbackName = login ?? "Elbo user";
    if (currentName.stdout.trim() === "") {
      yield* must("set your name", repoRoot, ["config", "user.name", fallbackName]);
    }
    if (currentEmail.stdout.trim() === "") {
      yield* must("set your email", repoRoot, [
        "config",
        "user.email",
        `${fallbackName}@users.noreply.github.com`,
      ]);
    }
  });

  const makeTeam = Effect.fn("TeamOnboarding.make")(function* (projectId: ProjectId) {
    const root = yield* rootOf(projectId);
    const { facts, repoRoot } = yield* factsOf(root);
    const plan = makeTeamPlan(facts);
    if (plan._tag === "blocked") return yield* fail(plan.reason);
    if (facts.isRepo && facts.hasCommits) {
      const branch = yield* run("read current branch", repoRoot, [
        "symbolic-ref",
        "--quiet",
        "HEAD",
      ]);
      if (branch.exitCode !== 0) {
        return yield* fail(
          "This folder is not on a branch (detached HEAD). Switch to a branch first, then try again.",
        );
      }
    }
    if (!facts.isRepo) yield* must("start Git", root, ["init", "-b", "main"]);
    // Before the first version is saved: a saved version keeps the file even after it is deleted.
    const secrets = yield* (
      facts.hasCommits
        ? secretsInVersions(git, repoRoot, plan.createRepo === null ? NOT_UPLOADED : ["HEAD"])
        : secretsBeforeFirstVersion(git, repoRoot)
    ).pipe(Effect.mapError((error) => fail(error.message)));
    if (secrets.length > 0) return yield* fail(teamSecretWords(secrets, facts.hasCommits));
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
        startDirectory: root,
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
          Effect.flatMap((planned) => {
            remote = planned;
            if (planned._tag === "localOnly") {
              return Effect.fail(
                new TeamProjectRegisterError({
                  detail: `The team was not started: ${planned.reason}.`,
                }),
              );
            }
            return Effect.void;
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

    // Commit .team/ (and t3.json when initTeamProject created or updated it); other changes stay untouched.
    const pathsToCommit = [
      ".team",
      ...(result.files.some((file) => file.path === "t3.json" && file.status !== "unchanged")
        ? ["t3.json"]
        : []),
    ];
    yield* must("add .team/", result.repoRoot, ["add", "--", ...pathsToCommit]);
    const staged = yield* run("check .team/", result.repoRoot, [
      "diff",
      "--cached",
      "--quiet",
      "--",
      ...pathsToCommit,
    ]);
    if (staged.exitCode !== 0) {
      yield* must("save .team/", result.repoRoot, [
        "commit",
        "-m",
        `Set up team ${result.teamFile.name}`,
        "--",
        ...pathsToCommit,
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
    if (!validLogin(login)) return yield* fail("Enter a valid GitHub username.");
    const status = yield* github.invite(repo, login).pipe(Effect.mapError(words));
    return inviteAnswer(status, login);
  });

  const joinable = Effect.gen(function* () {
    if ((yield* github.viewer) === null) {
      return {
        problem: SIGN_IN_FIRST,
        invites: [],
        repos: [],
      };
    }
    const [invites, repos] = yield* Effect.all([github.invitations, github.sharedRepos], {
      concurrency: 2,
    }).pipe(Effect.mapError(words));
    return { problem: null, invites, repos };
  });

  /** A copy of the repo an earlier Join already downloaded, so joining again opens that one. */
  const downloadedBefore = Effect.fn("TeamOnboarding.downloadedBefore")(function* (
    repo: RepoRef,
    parent: string,
    names: ReadonlyArray<string>,
  ) {
    for (const name of names) {
      if (name !== repo.name && !name.startsWith(`${repo.name}-`)) continue;
      const folder = path.join(parent, name);
      const answer = (args: ReadonlyArray<string>) =>
        run("look for an earlier download", folder, args).pipe(
          Effect.map((out) => (out.exitCode === 0 ? out.stdout.trim() : null)),
          Effect.orElseSucceed(() => null),
        );
      const remote = yield* answer(["remote", "get-url", "origin"]);
      const from = remote === null ? null : parseRepoInput(remote);
      if (
        from !== null &&
        `${from.owner}/${from.name}`.toLowerCase() === `${repo.owner}/${repo.name}`.toLowerCase() &&
        (yield* answer(["rev-parse", "--verify", "HEAD"])) !== null
      ) {
        return folder;
      }
    }
    return null;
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
    const before = yield* downloadedBefore(repo, parent, taken);
    const folder = before ?? path.join(parent, freeFolderName(repo.name, taken));
    if (before === null) yield* github.clone(repo, folder).pipe(Effect.mapError(words));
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
