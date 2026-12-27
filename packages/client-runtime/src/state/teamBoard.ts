/** The task board on Team home / Today: its columns and what is ready to check. */
import type { TeamClaimPullRequest, TeamTask, TeamTaskStatus } from "@t3tools/contracts/team";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";
import { isFirstVersionTask } from "@t3tools/contracts/teamTaskStart";
import { TEAM_PLAN_TASK_NOTE_START } from "@t3tools/contracts/teamTasks";

export const TASK_STATUS_WORDS: Record<TeamTaskStatus, string> = {
  todo: "To do",
  in_progress: "Being done",
  in_review: "To check",
  done: "Done",
};

export const TASK_STATUSES = Object.keys(TASK_STATUS_WORDS) as ReadonlyArray<TeamTaskStatus>;

const allTasks = (team: TeamFeedTeam) => [...team.tasks, ...(team.doneTasks ?? [])];

export function boardColumns(team: TeamFeedTeam) {
  const tasks = allTasks(team);
  return TASK_STATUSES.map((status) => ({
    status,
    title: TASK_STATUS_WORDS[status],
    tasks: tasks.filter((task) => task.status === status),
  }));
}

/** Whether a saved plan put tasks on the board. */
export const boardHasPlan = (team: TeamFeedTeam) =>
  allTasks(team).some((task) => task.note?.startsWith(TEAM_PLAN_TASK_NOTE_START));

/** A plan's code task that waits until the first version runs. */
export const waitsForFirstVersion = (team: TeamFeedTeam, task: TeamTask) =>
  task.status === "todo" &&
  task.paths.length > 0 &&
  task.note?.startsWith(TEAM_PLAN_TASK_NOTE_START) === true &&
  !isFirstVersionTask(task) &&
  team.tasks.some((other) => isFirstVersionTask(other) && other.status !== "done");

/** The one task the board points at: the first this person can start now, in the list's order. */
export const nextToStart = (team: TeamFeedTeam): TeamTask | undefined =>
  boardColumns(team)
    .find((column) => column.status === "todo")
    ?.tasks.find(
      (task) => (team.solo || task.ownerMemberId === team.me) && !waitsForFirstVersion(team, task),
    );

/** The pull request of the chat working on the task, as its owner's claims carry it. */
export function taskPullRequest(team: TeamFeedTeam, task: TeamTask): TeamClaimPullRequest | null {
  const { thread } = task;
  if (thread === null) return null;
  const claim = team.claims.find(
    (held) =>
      held.pullRequest !== undefined &&
      held.thread.threadId === thread.threadId &&
      held.thread.environmentId === thread.environmentId,
  );
  return claim?.pullRequest ?? null;
}

/** Teammates' tasks that wait for someone to check them. */
export const tasksToCheck = (team: TeamFeedTeam): ReadonlyArray<TeamTask> =>
  team.solo
    ? []
    : team.tasks.filter((task) => task.status === "in_review" && task.ownerMemberId !== team.me);
