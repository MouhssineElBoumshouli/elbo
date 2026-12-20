/**
 * The project page (fork-only, team/PROJECTS_PLAN.md slice 1): what a team project is for and
 * the instructions and decisions every agent on it follows, read from the team's `.team` folder.
 */
import * as Schema from "effect/Schema";

import { TeamId } from "./team.ts";

export const TeamProjectOverviewInput = Schema.Struct({ teamId: TeamId });
export type TeamProjectOverviewInput = typeof TeamProjectOverviewInput.Type;

export const TeamProjectDecision = Schema.Struct({
  title: Schema.String,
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
