/**
 * The project page (fork-only, team/PROJECTS_PLAN.md slices 1 and 2): what a team project is for,
 * the instructions and decisions every agent on it follows, read from the team's `.team` folder,
 * and its coordinator chat on this computer.
 */
import * as Schema from "effect/Schema";

import { ProjectId, ThreadId } from "./baseSchemas.ts";

export const TeamProjectOverviewInput = Schema.Struct({ projectId: ProjectId });
export type TeamProjectOverviewInput = typeof TeamProjectOverviewInput.Type;

export const TeamProjectDecision = Schema.Struct({
  title: Schema.String,
  /** What was chosen, such as "PostgreSQL"; missing from an older server, null when not said. */
  picked: Schema.optionalKey(Schema.NullOr(Schema.String)),
  /** Relative to the team's root, such as `.team/decisions/0003-database.md`. */
  file: Schema.String,
  status: Schema.Literals(["active", "proposed"]),
  who: Schema.String,
  /** As written in the file, such as `2026-12-20`; null when it has none. */
  date: Schema.NullOr(Schema.String),
});
export type TeamProjectDecision = typeof TeamProjectDecision.Type;

/** Each part is null when its file is missing; a project without a plan still has a page. */
export const TeamProjectOverviewResult = Schema.Struct({
  goal: Schema.NullOr(Schema.String),
  lead: Schema.NullOr(Schema.String),
  deadline: Schema.NullOr(Schema.String),
  /** The rulebook's text, cut short when it is very long. */
  instructions: Schema.NullOr(Schema.String),
  /** Decisions still in force, newest number first; replaced ones are left out. */
  decisions: Schema.Array(TeamProjectDecision),
  /** The project's coordinator chat on this computer, as last set; it may since be deleted. */
  coordinatorThreadId: Schema.NullOr(ThreadId),
});
export type TeamProjectOverviewResult = typeof TeamProjectOverviewResult.Type;

export class TeamProjectOverviewError extends Schema.TaggedError<TeamProjectOverviewError>()(
  "TeamProjectOverviewError",
  { detail: Schema.String },
) {
  override get message(): string {
    return this.detail;
  }
}

/** Makes the chat the project's coordinator on this computer, in place of any earlier one. */
export const TeamSetCoordinatorInput = Schema.Struct({ projectId: ProjectId, threadId: ThreadId });
export type TeamSetCoordinatorInput = typeof TeamSetCoordinatorInput.Type;

export class TeamCoordinatorError extends Schema.TaggedError<TeamCoordinatorError>()(
  "TeamCoordinatorError",
  { detail: Schema.String },
) {
  override get message(): string {
    return this.detail;
  }
}
