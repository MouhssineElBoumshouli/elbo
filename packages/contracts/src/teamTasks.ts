/**
 * What a person does with the team's tasks on the board (fork-only, team/UI_PLAN.md): add one,
 * change who has it or how far it is, or start it in a chat. Agents use the `team_task` tool.
 */
import * as Schema from "effect/Schema";

import { TrimmedNonEmptyString } from "./baseSchemas.ts";
import { TeamId, TeamMemberId, TeamTaskId, TeamTaskStatus, TeamThreadRef } from "./team.ts";

export const TEAM_TASK_LIMITS = { title: 160, note: 1000 } as const;

/** How the note of a task saved from a plan begins. */
export const TEAM_PLAN_TASK_NOTE_START = "From the plan";
/** Follows it on the plan's first task: the small version that runs, before anyone else starts. */
export const TEAM_PLAN_FIRST_VERSION = "First version";

export const TeamTaskInput = Schema.Union([
  Schema.TaggedStruct("add", {
    teamId: TeamId,
    title: TrimmedNonEmptyString.check(Schema.isMaxLength(TEAM_TASK_LIMITS.title)),
    note: Schema.String.check(Schema.isMaxLength(TEAM_TASK_LIMITS.note)),
    /** Null: nobody yet. */
    ownerMemberId: Schema.NullOr(TeamMemberId),
  }),
  Schema.TaggedStruct("change", {
    teamId: TeamId,
    taskId: TeamTaskId,
    title: Schema.optionalKey(
      TrimmedNonEmptyString.check(Schema.isMaxLength(TEAM_TASK_LIMITS.title)),
    ),
    note: Schema.optionalKey(Schema.String.check(Schema.isMaxLength(TEAM_TASK_LIMITS.note))),
    status: Schema.optionalKey(TeamTaskStatus),
    ownerMemberId: Schema.optionalKey(Schema.NullOr(TeamMemberId)),
  }),
  /** Takes it off the board for everyone. */
  Schema.TaggedStruct("delete", { teamId: TeamId, taskId: TeamTaskId }),
  /** The person works on it in this chat; it counts as being done once the chat's first message is sent. */
  Schema.TaggedStruct("start", { teamId: TeamId, taskId: TeamTaskId, thread: TeamThreadRef }),
]);
export type TeamTaskInput = typeof TeamTaskInput.Type;

export const TeamTaskResult = Schema.Struct({});
export type TeamTaskResult = typeof TeamTaskResult.Type;

export class TeamTaskError extends Schema.TaggedError<TeamTaskError>()("TeamTaskError", {
  detail: Schema.String,
}) {
  override get message(): string {
    return this.detail;
  }
}
