import type { OrchestrationV2ThreadShell } from "@t3tools/contracts/orchestrationV2";
import { visibleThreadPullRequests } from "@t3tools/shared/threadPullRequests";
import * as DateTime from "effect/DateTime";

/** Long enough for a week away from a project; work that resumes claims its files again. */
export const IDLE_CLAIM_MS = 7 * 24 * 60 * 60_000;

/**
 * Whether a chat has been quiet so long that its claims would only be false alarms: without a
 * merged pull request (work pushed straight to main) nothing else ever releases them. An open
 * pull request is unfinished work, however quiet.
 */
export const isIdleThread = (
  shell: Pick<
    OrchestrationV2ThreadShell,
    | "activeRunId"
    | "pullRequests"
    | "createdAt"
    | "latestRunRequestedAt"
    | "latestRunCompletedAt"
    | "latestUserMessageAt"
  >,
  nowMs: number,
): boolean => {
  if (shell.activeRunId !== null) return false;
  const hasOpenPullRequest = visibleThreadPullRequests(shell.pullRequests ?? []).some(
    (link) => link.snapshot === null || link.snapshot.state === "open",
  );
  if (hasOpenPullRequest) return false;
  const lastActiveMs = Math.max(
    ...[
      shell.createdAt,
      shell.latestRunRequestedAt,
      shell.latestRunCompletedAt,
      shell.latestUserMessageAt,
    ].map((at) => (at == null ? 0 : DateTime.toEpochMillis(at))),
  );
  return nowMs - lastActiveMs >= IDLE_CLAIM_MS;
};
