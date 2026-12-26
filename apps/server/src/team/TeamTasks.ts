/**
 * The task board's actions (`team.task` in `ws.ts`), as this server's person. Tasks also move on
 * their own as their chat gets on: see `TeamTaskProgress`.
 *
 * @module TeamTasks
 */
import type { TeamTask, TeamMemberId } from "@t3tools/contracts/team";
import {
  TeamTaskError,
  type TeamTaskInput,
  type TeamTaskResult,
} from "@t3tools/contracts/teamTasks";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";

import * as TeamService from "./TeamService.ts";

/** Why this person can't start the task, or null when they can. */
export function startProblem(
  task: Pick<TeamTask, "status" | "ownerMemberId">,
  me: TeamMemberId,
  nameOf: (memberId: TeamMemberId) => string,
): string | null {
  if (task.status === "done") return "This task is already done.";
  if (task.status !== "todo" && task.ownerMemberId !== null && task.ownerMemberId !== me) {
    return `${nameOf(task.ownerMemberId)} already started this task.`;
  }
  return null;
}

export class TeamTasks extends Context.Service<
  TeamTasks,
  { readonly act: (input: TeamTaskInput) => Effect.Effect<TeamTaskResult, TeamTaskError> }
>()("t3/team/TeamTasks") {}

const fail = (detail: string) => new TeamTaskError({ detail });

const make = Effect.gen(function* () {
  const teams = yield* TeamService.TeamService;

  const act = Effect.fn("TeamTasks.act")(
    function* (input: TeamTaskInput) {
      const { teamId } = input;
      const me = yield* teams.currentMember(teamId);
      if (Option.isNone(me)) return yield* fail("This team is not open here.");
      const actorMemberId = me.value.memberId;
      switch (input._tag) {
        case "add":
          yield* teams.createTask({
            teamId,
            actorMemberId,
            title: input.title,
            note: input.note,
            ownerMemberId: input.ownerMemberId ?? undefined,
          });
          break;
        case "change":
          yield* teams.updateTask({
            teamId,
            taskId: input.taskId,
            actorMemberId,
            title: input.title,
            note: input.note,
            status: input.status,
            ownerMemberId: input.ownerMemberId,
          });
          break;
        case "delete":
          yield* teams.deleteTask({ teamId, taskId: input.taskId, actorMemberId });
          break;
        case "start": {
          const task = yield* teams.getTask(teamId, input.taskId);
          if (Option.isNone(task)) return yield* fail("This task is gone.");
          const members = yield* teams.listMembers(teamId);
          const problem = startProblem(
            task.value,
            actorMemberId,
            (memberId) =>
              members.find((member) => member.memberId === memberId)?.displayName ?? memberId,
          );
          if (problem !== null) return yield* fail(problem);
          yield* teams.updateTask({
            teamId,
            taskId: input.taskId,
            actorMemberId,
            thread: input.thread,
            ownerMemberId: actorMemberId,
          });
          break;
        }
      }
      return {};
    },
    Effect.catch((error) => {
      switch (error._tag) {
        case "TeamTaskError":
          return Effect.fail(error);
        case "TeamTaskNotFoundError":
          return Effect.fail(fail("This task is gone."));
        case "TeamMemberNotFoundError":
          return Effect.fail(fail("That teammate is not in this team."));
        default:
          return Effect.logWarning("A team task could not be saved.", { error }).pipe(
            Effect.andThen(Effect.fail(fail("The task could not be saved. Try again."))),
          );
      }
    }),
  );

  return TeamTasks.of({ act });
});

export const layer = Layer.effect(TeamTasks, make);
