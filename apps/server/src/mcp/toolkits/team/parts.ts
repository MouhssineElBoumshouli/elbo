/**
 * `team_parts` and `team_assign_part` (team/PROJECTS_PLAN.md slice 2): the coordinator chat reads
 * the project's parts and ties the chat it started for one to that part. The shaping and the
 * refusals are pure; `partToolsFor` is the thin shell `handlers.ts` mounts.
 */
import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2ThreadLaunchWorkspaceStrategy } from "@t3tools/contracts/orchestrationV2";
import type { TeamTask, TeamTaskId, TeamThreadRef } from "@t3tools/contracts/team";
import { taskDetail, taskStartMessage } from "@t3tools/contracts/teamTaskStart";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import type * as Orchestrator from "../../../orchestration-v2/Orchestrator.ts";
import { sharedBranch } from "../../../team/share/sharedBranch.ts";
import type * as TeamService from "../../../team/TeamService.ts";
import type * as GitVcsDriver from "../../../vcs/GitVcsDriver.ts";
import { fromService, type TeamContext } from "./resolve.ts";
import { type TeamPart, TeamToolError, TeamToolFailedError } from "./tools.ts";

export interface PartViewer {
  /** This server: only its chats can be opened or messaged from here. */
  readonly environmentId: EnvironmentId;
  readonly names: ReadonlyMap<string, string>;
  readonly solo: boolean;
}

function teamPart(task: TeamTask, viewer: PartViewer): TeamPart {
  const notStarted = task.status === "todo" && task.thread === null;
  return {
    taskId: task.taskId,
    title: task.title,
    status: task.status,
    owner: task.ownerMemberId === null ? null : (viewer.names.get(task.ownerMemberId) ?? null),
    chat:
      task.thread !== null && task.thread.environmentId === viewer.environmentId
        ? { threadId: task.thread.threadId }
        : null,
    paths: task.paths,
    detail: taskDetail(task),
    startMessage: notStarted ? taskStartMessage(task, viewer.solo) : null,
  };
}

/** A part whose chat is gone, or whose draft was never sent: free to start again. */
const withoutChat = (task: TeamTask): TeamTask => ({
  ...task,
  thread: null,
  status: task.status === "in_progress" ? "todo" : task.status,
});

export const teamParts = (
  tasks: ReadonlyArray<TeamTask>,
  viewer: PartViewer,
): ReadonlyArray<TeamPart> =>
  tasks
    .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((task) => teamPart(task, viewer));

/**
 * Where a part's chat starts: its own copy from the team's main branch, so parts started side by
 * side don't edit one folder. Without a remote, the checkout's own branch; with neither, none.
 */
export function partsStartIn(git: {
  /** The shared project's branch on `origin`; null without a remote. */
  readonly shared: string | null;
  /** The checkout's branch; null when detached or before the first commit. */
  readonly branch: string | null;
}): OrchestrationV2ThreadLaunchWorkspaceStrategy | null {
  if (git.shared !== null) {
    return { type: "worktree", baseRef: `origin/${git.shared}`, startFromOrigin: true };
  }
  return git.branch === null ? null : { type: "worktree", baseRef: git.branch };
}

/** The chat a task is linked to now, as this server can see it. */
export type LinkedChat = "none" | "the same chat" | "a live chat" | "a deleted chat";

/** Where the chat to link is, next to the coordinator's own project. */
export type TargetChat = "same project" | "other project" | "missing";

/** The task to link, or why the part cannot be linked to the chat. */
export function checkAssignPart<T extends Pick<TeamTask, "title" | "status">>(input: {
  readonly task: T | null;
  readonly linked: LinkedChat;
  readonly target: TargetChat;
}): { readonly task: T } | { readonly refused: string } {
  const { task } = input;
  if (task === null)
    return { refused: "No part has that taskId. Call team_parts for the current list." };
  if (task.status === "done")
    return { refused: `"${task.title}" is done already; it needs no chat.` };
  if (input.linked === "a live chat") {
    return {
      refused: `"${task.title}" already has its own chat. Tell the user instead of starting another.`,
    };
  }
  if (input.target === "missing") {
    return {
      refused:
        "No chat with that threadId on this computer. Pass the threadId t3_thread_launch returned.",
    };
  }
  if (input.target === "other project") {
    return { refused: "That chat is in another project. Start the part's chat in this project." };
  }
  return { task };
}

const sameThread = (left: TeamThreadRef, right: TeamThreadRef) =>
  left.environmentId === right.environmentId && left.threadId === right.threadId;

export const partToolsFor = (deps: {
  readonly teams: TeamService.TeamService["Service"];
  readonly orchestrator: Orchestrator.OrchestratorV2["Service"];
  readonly git: GitVcsDriver.GitVcsDriver["Service"];
  readonly namesOf: (
    context: TeamContext,
  ) => Effect.Effect<ReadonlyMap<string, string>, TeamToolError | TeamToolFailedError>;
}) => {
  const { teams, orchestrator } = deps;

  const viewerOf = (context: TeamContext) =>
    deps.namesOf(context).pipe(
      Effect.map((names): PartViewer => ({
        environmentId: context.thread.environmentId,
        names,
        solo: context.solo,
      })),
    );

  const shellOf = (threadId: ThreadId) =>
    orchestrator
      .getThreadShell(threadId)
      .pipe(
        Effect.mapError(
          (cause) => new TeamToolFailedError({ operation: "read a part's chat", cause }),
        ),
      );

  // A git failure reads as "no answer": the parts list matters more than where they start.
  const gitLine = (cwd: string, args: ReadonlyArray<string>) =>
    deps.git
      .execute({
        operation: "TeamTools.partsStartIn",
        cwd,
        args,
        allowNonZeroExit: true,
        timeoutMs: 5_000,
      })
      .pipe(
        Effect.map((result) => (result.exitCode === 0 ? result.stdout.trim() || null : null)),
        Effect.orElseSucceed(() => null),
      );

  const startInOf = (cwd: string) =>
    Effect.all({
      shared: sharedBranch(deps.git, cwd).pipe(
        Effect.map((branch) => branch ?? null),
        Effect.orElseSucceed(() => null),
      ),
      branch: gitLine(cwd, ["symbolic-ref", "--quiet", "--short", "HEAD"]),
    }).pipe(Effect.map(partsStartIn));

  const withoutGoneChat = (context: TeamContext) => (task: TeamTask) =>
    task.thread === null || task.thread.environmentId !== context.thread.environmentId
      ? Effect.succeed(task)
      : shellOf(task.thread.threadId).pipe(
          Effect.map((shell) => (shell === null ? withoutChat(task) : task)),
        );

  const parts = Effect.fn("TeamTools.parts")(function* (context: TeamContext) {
    const listed = yield* teams
      .listTasks(context.teamFile.teamId)
      .pipe(Effect.mapError(fromService("parts")));
    const tasks = yield* Effect.forEach(listed, withoutGoneChat(context));
    return {
      parts: teamParts(tasks, yield* viewerOf(context)),
      startIn: yield* startInOf(context.workingFolder),
    };
  });

  const assign = Effect.fn("TeamTools.assignPart")(function* (
    context: TeamContext,
    input: { readonly taskId: TeamTaskId; readonly threadId: ThreadId },
  ) {
    const teamId = context.teamFile.teamId;
    const target: TeamThreadRef = {
      environmentId: context.thread.environmentId,
      threadId: input.threadId,
    };
    const task = Option.getOrNull(
      yield* teams.getTask(teamId, input.taskId).pipe(Effect.mapError(fromService("assign"))),
    );
    const linkedThread = task?.thread ?? null;
    const linked: LinkedChat =
      linkedThread === null
        ? "none"
        : sameThread(linkedThread, target)
          ? "the same chat"
          : // Another computer's chat can't be looked up from here; it counts as live.
            linkedThread.environmentId !== target.environmentId ||
              (yield* shellOf(linkedThread.threadId)) !== null
            ? "a live chat"
            : "a deleted chat";
    const [targetShell, ownShell] = yield* Effect.all([
      shellOf(input.threadId),
      shellOf(context.thread.threadId),
    ]);
    const checked = checkAssignPart({
      task,
      linked,
      target:
        targetShell === null
          ? "missing"
          : targetShell.projectId === ownShell?.projectId
            ? "same project"
            : "other project",
    });
    if ("refused" in checked) return yield* new TeamToolError({ detail: checked.refused });
    const updated = yield* teams
      .updateTask({
        teamId,
        taskId: checked.task.taskId,
        actorMemberId: context.member.memberId,
        thread: target,
        ownerMemberId: context.member.memberId,
      })
      .pipe(Effect.mapError(fromService("assign")));
    return teamPart(updated, yield* viewerOf(context));
  });

  return { parts, assign };
};
