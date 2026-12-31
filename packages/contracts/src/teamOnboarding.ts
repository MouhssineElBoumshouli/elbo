/**
 * The team flow without a terminal (fork-only, team/FINISH_LINE.md row 8): make a team project,
 * invite a teammate, and join a team from GitHub.
 */
import * as Schema from "effect/Schema";

import { ProjectId } from "./baseSchemas.ts";

export class TeamOnboardingError extends Schema.TaggedError<TeamOnboardingError>()(
  "TeamOnboardingError",
  { detail: Schema.String },
) {
  override get message(): string {
    return this.detail;
  }
}

export const TeamMakePreviewInput = Schema.Struct({ projectId: ProjectId });
export type TeamMakePreviewInput = typeof TeamMakePreviewInput.Type;
/** What "Make this a team project" will do, for the one confirm. */
export const TeamMakePreview = Schema.Union([
  Schema.TaggedStruct("blocked", {
    reason: Schema.String,
    /** GitHub sign-in is what is missing: the dialog offers Setup. */
    needsSignIn: Schema.optional(Schema.Boolean),
  }),
  Schema.TaggedStruct("ready", {
    steps: Schema.Array(Schema.String),
    /** "owner/name" of the private repo it creates, or null. */
    createRepo: Schema.NullOr(Schema.String),
  }),
]);
export type TeamMakePreview = typeof TeamMakePreview.Type;

export const TeamMakeInput = Schema.Struct({ projectId: ProjectId });
export type TeamMakeInput = typeof TeamMakeInput.Type;
export const TeamMakeResult = Schema.Struct({ teamName: Schema.String, repo: Schema.String });
export type TeamMakeResult = typeof TeamMakeResult.Type;

export const TeamInviteInput = Schema.Struct({
  projectId: ProjectId,
  login: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(39)),
});
export type TeamInviteInput = typeof TeamInviteInput.Type;
export const TeamInviteResult = Schema.Struct({ ok: Schema.Boolean, text: Schema.String });
export type TeamInviteResult = typeof TeamInviteResult.Type;

export const TeamJoinableInput = Schema.Struct({});
export type TeamJoinableInput = typeof TeamJoinableInput.Type;
export const TeamJoinable = Schema.Struct({
  /** Null when signed in to GitHub; otherwise what to do. */
  problem: Schema.NullOr(Schema.String),
  invites: Schema.Array(
    Schema.Struct({ id: Schema.Number, repo: Schema.String, from: Schema.NullOr(Schema.String) }),
  ),
  repos: Schema.Array(
    Schema.Struct({ repo: Schema.String, pushedAt: Schema.NullOr(Schema.String) }),
  ),
});
export type TeamJoinable = typeof TeamJoinable.Type;

export const TeamJoinInput = Schema.Struct({
  /** A GitHub link or "owner/name". */
  repo: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(300)),
  /** The invite to accept first, if any. */
  invitationId: Schema.NullOr(Schema.Number),
});
export type TeamJoinInput = typeof TeamJoinInput.Type;
/** The downloaded folder; the client adds it as a project. */
export const TeamJoinResult = Schema.Struct({ workspaceRoot: Schema.String, title: Schema.String });
export type TeamJoinResult = typeof TeamJoinResult.Type;

/** Newer shared team files on GitHub ("New plan from Mouhssine. Get it"). */
export const TeamLatestInput = Schema.Struct({ projectId: ProjectId });
export type TeamLatestInput = typeof TeamLatestInput.Type;
export const TeamLatest = Schema.Struct({
  update: Schema.NullOr(
    Schema.Struct({
      text: Schema.String,
      from: Schema.String,
      /** Null when "Get it" can pull them in; otherwise why it can't, in words. */
      blocked: Schema.NullOr(Schema.String),
    }),
  ),
});
export type TeamLatest = typeof TeamLatest.Type;
