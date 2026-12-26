/**
 * Moves tasks across the board as their chats get on (rules in `taskProgress.ts`). Each server
 * follows only the chats it runs, so a task is moved by one computer: its owner's.
 *
 * @module TeamTaskProgress
 */
import type { TeamId, TeamTaskId } from "@t3tools/contracts/team";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schedule from "effect/Schedule";

import * as ServerEnvironment from "../environment/ServerEnvironment.ts";
import * as Orchestrator from "../orchestration-v2/Orchestrator.ts";
import { forkParked } from "../serverActivation.ts";
import { currentPullRequestSnapshot } from "./mergeOrder.ts";
import { movedStatus, type TaskSignal, taskSignal } from "./taskProgress.ts";
import * as TeamService from "./TeamService.ts";

const CHECK_INTERVAL = "10 seconds";

export const make = Effect.gen(function* () {
  const teams = yield* TeamService.TeamService;
  const orchestrator = yield* Orchestrator.OrchestratorV2;
  const environmentId = yield* (yield* ServerEnvironment.ServerEnvironment).getEnvironmentId;
  const seen = new Map<TeamTaskId, TaskSignal["reached"] | null>();

  const checkTeam = Effect.fn("TeamTaskProgress.checkTeam")(function* (teamId: TeamId) {
    const me = yield* teams.currentMember(teamId);
    if (Option.isNone(me)) return;
    for (const task of yield* teams.listTasks(teamId)) {
      if (task.status === "done" || task.thread?.environmentId !== environmentId) continue;
      const shell = yield* orchestrator.getThreadShell(task.thread.threadId);
      if (shell === null || shell.deletedAt != null) {
        // Its chat was deleted, so nobody is doing it any more.
        if (task.status === "in_progress") {
          yield* teams.updateTask({
            teamId,
            taskId: task.taskId,
            actorMemberId: me.value.memberId,
            status: "todo",
            thread: null,
          });
        }
        continue;
      }
      const signal = taskSignal({
        startedAt:
          shell.latestRunId === null || shell.latestRunRequestedAt == null
            ? null
            : DateTime.formatIso(shell.latestRunRequestedAt),
        pullRequest: currentPullRequestSnapshot(shell.pullRequests),
      });
      const status = movedStatus(task, signal, seen.get(task.taskId));
      if (status !== null) {
        yield* teams.updateTask({
          teamId,
          taskId: task.taskId,
          actorMemberId: me.value.memberId,
          status,
        });
      }
      seen.set(task.taskId, signal?.reached ?? null);
    }
  });

  return Effect.gen(function* () {
    for (const team of yield* teams.listTeams()) {
      yield* checkTeam(team.teamId).pipe(
        Effect.catchCause((cause) =>
          Effect.logWarning("Moving team tasks failed.", { teamId: team.teamId, cause }),
        ),
      );
    }
  }).pipe(Effect.catchCause((cause) => Effect.logWarning("Moving team tasks failed.", { cause })));
});

export const TeamTaskProgressLive = Layer.effectDiscard(
  Effect.gen(function* () {
    const check = yield* make;
    yield* forkParked(check.pipe(Effect.repeat(Schedule.spaced(CHECK_INTERVAL))));
  }),
);
