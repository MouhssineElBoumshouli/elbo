// oxlint-disable effecttsgo/effect-fn-opportunity -- team code predates this style rule (v0.1.10 sync).
/**
 * thread -> project -> working folder -> `.team/team.json` -> team and this
 * server's member (team/DESIGN.md D5). Shared by the team tools, the team
 * briefing and automatic notes, so all agree on which threads are in a team.
 *
 * The team state lives on the project's remote (team/STORAGE_PLAN.md), so
 * opening the team asks the Git host whether this person may use it. It never
 * starts the team state: only `t3 team init` does.
 *
 * A project with no `.team/team.json` gets its solo team, kept on this
 * computer (team/state/SoloTeam.ts): the same tools, between the person's own
 * chats. Its root is the thread's working folder (see team/soloTeamRoot.ts for "No project").
 */
import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { TeamFile, TeamMember, TeamThreadRef } from "@t3tools/contracts/team";
import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import type * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";

import * as ServerConfig from "../../../config.ts";
import * as Orchestrator from "../../../orchestration-v2/Orchestrator.ts";
import * as ProjectService from "../../../project/ProjectService.ts";
import type { TeamServiceError } from "../../../team/TeamErrors.ts";
import { findTeamFile as findTeamFileIn } from "../../../team/TeamProjectFiles.ts";
import { soloTeamRoot } from "../../../team/soloTeamRoot.ts";
import * as TeamService from "../../../team/TeamService.ts";
import { type NotInTeamResult, TeamToolError, TeamToolFailedError } from "./tools.ts";

const NOT_IN_TEAM: NotInTeamResult = {
  inTeam: false,
  message: "This project is not in a team, so team tools do nothing here. Carry on without them.",
};

/** Why this server cannot use the team a project names, in words the agent can pass on. */
const notInTeamReason = (
  teamFile: TeamFile,
  membership: Exclude<TeamService.TeamMembership, { readonly status: "member" }>,
): NotInTeamResult => {
  const why = (() => {
    switch (membership.status) {
      case "noRemote":
        return "its Git repo has no origin remote, where the team's shared state lives";
      case "signedOut":
        return "this computer is not signed in to GitHub (run gh auth login)";
      case "noAccess":
        return "the GitHub account signed in here cannot see the project's repo";
      case "noPushAccess":
        return "the GitHub account signed in here cannot push to the project's repo";
      case "noTeamState":
        return "the project's remote has no team state yet (elbo team init starts it)";
      case "otherTeam":
        return `the project's remote holds the state of another team (${membership.teamId})`;
      case "unavailable":
        return `the team state could not be read right now: ${membership.detail}`;
    }
  })();
  return {
    inTeam: false,
    message: `This project is in team ${teamFile.name}, but ${why}. Team tools do nothing here.`,
  };
};

export interface TeamContext {
  readonly teamFile: TeamFile;
  /** A solo team: every claim and note is one of this person's own chats. */
  readonly solo: boolean;
  readonly member: TeamMember;
  readonly thread: TeamThreadRef;
  readonly teamRoot: string;
  readonly workingFolder: string;
}

export type Resolved =
  | { readonly _tag: "NotInTeam"; readonly result: NotInTeamResult }
  | { readonly _tag: "InTeam"; readonly context: TeamContext };

const notInTeam = (result: NotInTeamResult): Resolved => ({ _tag: "NotInTeam", result });
const inTeamWith = (context: TeamContext): Resolved => ({ _tag: "InTeam", context });

export const fromService = (operation: string) => (error: TeamServiceError) =>
  error._tag === "TeamStorageError"
    ? new TeamToolFailedError({ operation, cause: error })
    : new TeamToolError({ detail: error.message });

/**
 * The team a project folder is in, as this server's member: the shared team its `.team/team.json`
 * names, else its solo team. For a chat, `workingFolder` is the chat's worktree or project root.
 */
export const openProjectTeam = (input: {
  readonly workingFolder: string;
  readonly projectRoot: string;
  readonly projectName: string;
  readonly thread: TeamThreadRef;
}) =>
  Effect.gen(function* () {
    const teams = yield* TeamService.TeamService;
    const found = yield* findTeamFileIn(input.workingFolder).pipe(
      Effect.mapError(
        (error) => new TeamToolError({ detail: `${error.filePath}: ${error.detail}` }),
      ),
    );
    if (Option.isNone(found)) {
      const solo = yield* teams
        .openSolo({ projectRoot: input.projectRoot, name: input.projectName })
        .pipe(Effect.mapError(fromService("lookup")));
      if (solo.status !== "member") return notInTeam(NOT_IN_TEAM);
      const path = yield* Path.Path;
      const { baseDir } = yield* ServerConfig.ServerConfig;
      return inTeamWith({
        teamFile: { teamId: solo.team.teamId, name: solo.team.name },
        solo: yield* teams.isSolo(solo.team.teamId),
        member: solo.member,
        thread: input.thread,
        teamRoot: soloTeamRoot({ ...input, scratchRoot: path.resolve(baseDir, "scratch") }, path),
        workingFolder: input.workingFolder,
      });
    }
    const { teamFile, teamRoot } = found.value;
    const membership = yield* teams
      .openTeam({ teamFile, checkout: teamRoot })
      .pipe(Effect.mapError(fromService("lookup")));
    if (membership.status !== "member") return notInTeam(notInTeamReason(teamFile, membership));
    return inTeamWith({
      teamFile,
      solo: false,
      member: membership.member,
      thread: input.thread,
      teamRoot,
      workingFolder: input.workingFolder,
    });
  });

/**
 * One turn start resolves the same chat several times (turn note, briefing, edit checks), each a
 * thread and project read, a folder walk and a team open. Reusing a result for a moment does it
 * once; a team made or joined shows within the moment.
 */
const RESOLVE_REUSE_MS = 2_000;

export const makeTeamResolver = Effect.gen(function* () {
  const recentlyResolved = new Map<string, { readonly at: number; readonly value: Resolved }>();
  const teams = yield* TeamService.TeamService;
  const orchestrator = yield* Orchestrator.OrchestratorV2;
  const projects = yield* ProjectService.ProjectService;
  const fileContext = yield* Effect.context<
    FileSystem.FileSystem | Path.Path | ServerConfig.ServerConfig
  >();

  const lookupFailed = (operation: string) => (cause: unknown) =>
    new TeamToolFailedError({ operation, cause });

  const resolveNow = (scope: {
    readonly environmentId: EnvironmentId;
    readonly threadId: ThreadId;
  }) =>
    Effect.gen(function* () {
      const thread = yield* orchestrator
        .getThreadShell(scope.threadId)
        .pipe(Effect.mapError(lookupFailed("lookup")));
      if (thread === null) {
        return yield* new TeamToolError({ detail: `Thread ${scope.threadId} was not found.` });
      }
      const project = yield* projects
        .getById(thread.projectId)
        .pipe(Effect.mapError(lookupFailed("lookup")));
      if (Option.isNone(project)) {
        return yield* new TeamToolError({ detail: "This thread's project was not found." });
      }
      return yield* openProjectTeam({
        workingFolder: thread.worktreePath ?? project.value.workspaceRoot,
        projectRoot: project.value.workspaceRoot,
        projectName: project.value.title,
        thread: { environmentId: scope.environmentId, threadId: scope.threadId },
      }).pipe(Effect.provideService(TeamService.TeamService, teams), Effect.provide(fileContext));
    });

  const resolve = (scope: { readonly environmentId: EnvironmentId; readonly threadId: ThreadId }) =>
    Effect.gen(function* () {
      const key = `${scope.environmentId}/${scope.threadId}`;
      const now = yield* Clock.currentTimeMillis;
      const cached = recentlyResolved.get(key);
      if (cached !== undefined && now - cached.at < RESOLVE_REUSE_MS) return cached.value;
      const value = yield* resolveNow(scope);
      if (recentlyResolved.size > 500) recentlyResolved.clear();
      recentlyResolved.set(key, { at: now, value });
      return value;
    });

  return { resolve };
});
