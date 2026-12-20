/** The task board on Team home / Today: its columns, what is ready to check, and a task's first message. */
import {
  TEAM_PLAN_FIRST_VERSION,
  TEAM_PLAN_TASK_NOTE_START,
  type TeamClaimPullRequest,
  type TeamFeedTeam,
  type TeamTask,
  type TeamTaskStatus,
} from "@t3tools/contracts";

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

/** The task's note without the words that mark it as a plan's. */
export function taskDetail(task: Pick<TeamTask, "note">): string | null {
  const note = task.note?.startsWith(TEAM_PLAN_TASK_NOTE_START)
    ? task.note.slice(TEAM_PLAN_TASK_NOTE_START.length).replace(/^[\s·]+/u, "")
    : task.note;
  return note?.trim() ? note.trim() : null;
}

/** The plan's first task: the small version that runs. */
export const isFirstVersion = (task: Pick<TeamTask, "note">) =>
  task.note?.startsWith(TEAM_PLAN_TASK_NOTE_START) === true &&
  taskDetail(task)?.startsWith(TEAM_PLAN_FIRST_VERSION) === true;

/** A plan's code task that waits until the first version runs. */
export const waitsForFirstVersion = (team: TeamFeedTeam, task: TeamTask) =>
  task.status === "todo" &&
  task.paths.length > 0 &&
  task.note?.startsWith(TEAM_PLAN_TASK_NOTE_START) === true &&
  !isFirstVersion(task) &&
  team.tasks.some((other) => isFirstVersion(other) && other.status !== "done");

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

/** The first message of the chat a task is started in. */
export function taskStartMessage(
  task: Pick<TeamTask, "title" | "note" | "paths">,
  solo: boolean,
): string {
  const detail = taskDetail(task);
  if (isFirstVersion(task)) {
    return [
      `Let's build the first version: ${task.title}`,
      `Details: ${detail}`,
      "",
      "Read .team/plan.md first and follow its decisions. Build only the smallest thing that really runs from start to end; leave everything else for later. Make the technical choices yourself and tell me in plain words what you chose.",
      `When it runs, open it for me, and tell me exactly what to click and what I should see. ${solo ? "Then wait for me to say it works." : "Once I say it works, open a pull request so the others can start from it."}`,
    ].join("\n");
  }
  return [
    `Our task: ${task.title}`,
    ...(detail === null ? [] : [`Details: ${detail}`]),
    ...(task.paths.length === 0 ? [] : [`Stay in: ${task.paths.join(", ")}`]),
    "",
    "Read .team/plan.md first if it is there, and follow its decisions so this fits the rest of the project. Before you build, tell me in a few plain sentences what you will do.",
    solo
      ? "When it works, run the whole project, not only this part. Tell me in plain words whether everything still works, and how to try it."
      : "If this needs another task that is not merged yet, stop and tell me. When it works, bring in the team's newest version and run the whole project, not only this part. Tell me in plain words whether everything still works and how to try it, then open a pull request so a teammate can check it.",
  ].join("\n");
}
