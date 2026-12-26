// oxlint-disable effecttsgo/effect-fn-opportunity -- one small step inside a traced one.
// team-layer: the board follows a share. Shared work is in the project for everyone, which is what
// a merged pull request means too, so the chat's task is done; undoing the share reopens it.
import type { TeamId, TeamMemberId, TeamThreadRef } from "@t3tools/contracts/team";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import type { TeamService } from "../TeamService.ts";

export const moveTaskOfShare = (
  teams: Pick<TeamService["Service"], "findTaskForThread" | "updateTask">,
  input: {
    readonly teamId: TeamId;
    readonly memberId: TeamMemberId;
    readonly thread: TeamThreadRef;
    readonly to: "done" | "in_progress";
  },
) =>
  Effect.gen(function* () {
    const task = yield* teams.findTaskForThread(input.teamId, input.thread);
    if (Option.isNone(task) || task.value.status === input.to) return;
    if (input.to === "in_progress" && task.value.status !== "done") return;
    yield* teams.updateTask({
      teamId: input.teamId,
      taskId: task.value.taskId,
      actorMemberId: input.memberId,
      status: input.to,
    });
  }).pipe(
    Effect.catchCause((cause) =>
      Effect.logWarning("Team share: the chat's task did not move.", { cause }),
    ),
  );
