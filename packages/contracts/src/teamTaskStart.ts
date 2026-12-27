/**
 * A team task's first chat message (fork-only): shared by the board, which starts a part in a
 * chat, and the coordinator's agent tools on the server.
 */
import type { TeamTask } from "./team.ts";
import { TEAM_PLAN_FIRST_VERSION, TEAM_PLAN_TASK_NOTE_START } from "./teamTasks.ts";

/** The task's note without the words that mark it as a plan's. */
export function taskDetail(task: Pick<TeamTask, "note">): string | null {
  const note = task.note?.startsWith(TEAM_PLAN_TASK_NOTE_START)
    ? task.note.slice(TEAM_PLAN_TASK_NOTE_START.length).replace(/^[\s·]+/u, "")
    : task.note;
  return note?.trim() ? note.trim() : null;
}

/** The task's note with new details, still marked as a plan's when it was one. */
export function taskNoteWith(task: Pick<TeamTask, "note">, detail: string): string {
  if (task.note?.startsWith(TEAM_PLAN_TASK_NOTE_START) !== true) return detail;
  return detail === "" ? TEAM_PLAN_TASK_NOTE_START : `${TEAM_PLAN_TASK_NOTE_START} · ${detail}`;
}

/** The plan's first task: the small version that runs. */
export const isFirstVersionTask = (task: Pick<TeamTask, "note">) =>
  task.note?.startsWith(TEAM_PLAN_TASK_NOTE_START) === true &&
  taskDetail(task)?.startsWith(TEAM_PLAN_FIRST_VERSION) === true;

/** The detail under a task's title, without the "First version" its title already says. */
export function taskDetailLine(task: Pick<TeamTask, "note" | "title">): string | null {
  const detail = taskDetail(task);
  if (detail === null || !task.title.startsWith(TEAM_PLAN_FIRST_VERSION)) return detail;
  const rest = detail.startsWith(TEAM_PLAN_FIRST_VERSION)
    ? detail.slice(TEAM_PLAN_FIRST_VERSION.length).replace(/^[\s·]+/u, "")
    : detail;
  return rest === "" ? null : rest;
}

/** The first message of the chat a task is started in. */
export function taskStartMessage(
  task: Pick<TeamTask, "title" | "note" | "paths">,
  solo: boolean,
): string {
  const detail = taskDetail(task);
  if (isFirstVersionTask(task)) {
    return [
      `Let's build the first version: ${task.title}`,
      `Details: ${detail}`,
      "",
      "Read .team/plan.md first and follow its decisions. Build only the smallest thing that really runs from start to end; leave everything else for later. Make the technical choices yourself and tell me in plain words what you chose.",
      `When it runs, open it for me, and tell me exactly what to click and what I should see. ${solo ? "Then wait for me to say it works." : "Once I say it works, tell me it is ready to share, so the others can start from it."}`,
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
      : "If this needs another task that is not merged yet, stop and tell me. When it works, run the whole project, not only this part. Tell me in plain words whether everything still works and how to try it, and that it is ready to share with the team.",
  ].join("\n");
}
