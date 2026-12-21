/**
 * "Send a copy" (fork-only, team/PROJECTS_PLAN.md slice 3): the text of one chat, sent to one
 * teammate through the team state, and opened on their computer as a new chat whose AI already
 * knows it. Each copy is its own file, `copies/<login>/<environmentId>/<copyId>.json`, so the
 * writer file is not pushed again with it on every sync.
 */
import * as Schema from "effect/Schema";

import { IsoDateTime, ProjectId, ThreadId, TrimmedNonEmptyString } from "./baseSchemas.ts";
import { TeamMemberId } from "./team.ts";
import { TeamLogin } from "./teamState.ts";

export const TEAM_STATE_COPIES_DIRECTORY = "copies";
/** All the message text of one copy together; the newest whole messages that fit are kept. */
export const TEAM_CHAT_COPY_MAX_CHARS = 40_000;
/** Readers ignore older copies, and the sender's server drops its own when it sends the next. */
export const TEAM_CHAT_COPY_DAYS = 14;

/** Only text: no attachments, tool output or images. */
export const TeamChatCopyMessage = Schema.Struct({
  role: Schema.Literals(["user", "assistant"]),
  text: Schema.String,
});
export type TeamChatCopyMessage = typeof TeamChatCopyMessage.Type;

export const TeamStateChatCopy = Schema.Struct({
  format: Schema.Literal(1),
  copyId: TrimmedNonEmptyString,
  from: TeamLogin,
  fromName: Schema.String,
  to: TeamLogin,
  title: Schema.String,
  sentAt: IsoDateTime,
  /** Earlier messages were left out to stay within {@link TEAM_CHAT_COPY_MAX_CHARS}. */
  truncated: Schema.Boolean,
  messages: Schema.Array(TeamChatCopyMessage),
});
export type TeamStateChatCopy = typeof TeamStateChatCopy.Type;

export const TeamSendChatCopyInput = Schema.Struct({ threadId: ThreadId, to: TeamMemberId });
export type TeamSendChatCopyInput = typeof TeamSendChatCopyInput.Type;

export const TeamSendChatCopyResult = Schema.Struct({ copyId: TrimmedNonEmptyString });
export type TeamSendChatCopyResult = typeof TeamSendChatCopyResult.Type;

export const TeamChatCopiesInput = Schema.Struct({ projectId: ProjectId });
export type TeamChatCopiesInput = typeof TeamChatCopiesInput.Type;

export const TeamChatCopySummary = Schema.Struct({
  copyId: TrimmedNonEmptyString,
  fromName: Schema.String,
  title: Schema.String,
  sentAt: IsoDateTime,
  messageCount: Schema.Number,
  truncated: Schema.Boolean,
});
export type TeamChatCopySummary = typeof TeamChatCopySummary.Type;

/** Copies sent to this person in the project's team, newest first. */
export const TeamChatCopiesResult = Schema.Struct({ copies: Schema.Array(TeamChatCopySummary) });
export type TeamChatCopiesResult = typeof TeamChatCopiesResult.Type;

/** `threadId` is the draft chat just opened for the copy; its id stays once it is sent. */
export const TeamOpenChatCopyInput = Schema.Struct({
  projectId: ProjectId,
  copyId: TrimmedNonEmptyString,
  threadId: ThreadId,
});
export type TeamOpenChatCopyInput = typeof TeamOpenChatCopyInput.Type;

export const TeamOpenChatCopyResult = Schema.Struct({});
export type TeamOpenChatCopyResult = typeof TeamOpenChatCopyResult.Type;

export class TeamChatCopyError extends Schema.TaggedError<TeamChatCopyError>()(
  "TeamChatCopyError",
  { detail: Schema.String },
) {
  override get message(): string {
    return this.detail;
  }
}
