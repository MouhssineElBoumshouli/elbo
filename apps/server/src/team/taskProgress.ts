/** When a task on the board moves by itself: its chat started, its pull request opened or merged. */
import type { TeamTask, TeamTaskStatus } from "@t3tools/contracts/team";

/** The furthest thing a task's chat has reached, and when. */
export interface TaskSignal {
  readonly reached: Exclude<TeamTaskStatus, "todo">;
  /** Null when the host did not say. */
  readonly at: string | null;
}

export function taskSignal(chat: {
  readonly startedAt: string | null;
  readonly pullRequest: {
    readonly state: string;
    readonly isDraft: boolean;
    readonly updatedAt: string | null;
  } | null;
}): TaskSignal | null {
  const { pullRequest } = chat;
  if (pullRequest?.state === "merged") return { reached: "done", at: pullRequest.updatedAt };
  if (pullRequest?.state === "open" && !pullRequest.isDraft) {
    return { reached: "in_review", at: pullRequest.updatedAt };
  }
  return chat.startedAt === null ? null : { reached: "in_progress", at: chat.startedAt };
}

const ORDER: ReadonlyArray<TeamTaskStatus> = ["todo", "in_progress", "in_review", "done"];

/**
 * Where the task moves now, or null to leave it. Only forward, and only on news: a person who
 * moved a card back by hand keeps it there until its chat gets further. `seen` is what this server
 * last saw (undefined right after a start, when the times decide instead).
 */
export function movedStatus(
  task: Pick<TeamTask, "status" | "updatedAt">,
  signal: TaskSignal | null,
  seen: TaskSignal["reached"] | null | undefined,
): TeamTaskStatus | null {
  if (signal === null || signal.reached === seen) return null;
  if (seen === undefined && !(Date.parse(signal.at ?? "") > Date.parse(task.updatedAt)))
    return null;
  return ORDER.indexOf(signal.reached) > ORDER.indexOf(task.status) ? signal.reached : null;
}
