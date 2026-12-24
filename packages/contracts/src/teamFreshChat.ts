/**
 * "Fresh start" (fork-only): a short note about a long chat, with which the same chat goes on in a
 * new AI session, so each message no longer re-reads the whole old conversation.
 */
import * as Schema from "effect/Schema";

import { ThreadId, TrimmedNonEmptyString } from "./baseSchemas.ts";

/** Re-read with every message after it, so it must stay small. */
export const TEAM_FRESH_NOTE_MAX_CHARS = 8_000;

export const TeamWriteFreshNoteInput = Schema.Struct({ threadId: ThreadId });
export type TeamWriteFreshNoteInput = typeof TeamWriteFreshNoteInput.Type;

export const TeamWriteFreshNoteResult = Schema.Struct({
  note: TrimmedNonEmptyString,
  /** No AI could write it, so it only quotes the last messages. */
  quoted: Schema.Boolean,
});
export type TeamWriteFreshNoteResult = typeof TeamWriteFreshNoteResult.Type;

export class TeamFreshChatError extends Schema.TaggedError<TeamFreshChatError>()(
  "TeamFreshChatError",
  { detail: Schema.String },
) {
  override get message(): string {
    return this.detail;
  }
}
