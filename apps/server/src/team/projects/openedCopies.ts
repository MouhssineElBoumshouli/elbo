// team-layer: the chats opened from a teammate's copy on this computer (PROJECTS_PLAN.md slice 3),
// as stored in `<stateDir>/team/opened-copies.json`. Pure; TeamOpenedCopies.ts reads and writes it.
// The text is kept here so the chat goes on working after the sender's copy expires.
import { ThreadId } from "@t3tools/contracts/baseSchemas";
import { TeamChatCopyMessage } from "@t3tools/contracts/teamChatCopy";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

export const OpenedCopy = Schema.Struct({
  copyId: Schema.String,
  fromName: Schema.String,
  title: Schema.String,
  truncated: Schema.Boolean,
  messages: Schema.Array(TeamChatCopyMessage),
});
export type OpenedCopy = typeof OpenedCopy.Type;

export type OpenedCopies = ReadonlyMap<ThreadId, OpenedCopy>;

const OpenedCopiesFile = Schema.fromJsonString(
  Schema.Struct({ version: Schema.Literal(1), copies: Schema.Record(ThreadId, OpenedCopy) }),
);
const decodeFile = Schema.decodeUnknownOption(OpenedCopiesFile);
const encodeFile = Schema.encodeSync(OpenedCopiesFile);

/** A missing or unreadable file means no opened copies: those chats go on without the old text. */
export function decodeOpenedCopies(text: string | null): OpenedCopies {
  const file = text === null ? Option.none() : decodeFile(text);
  return Option.match(file, {
    onNone: () => new Map(),
    onSome: ({ copies }) =>
      new Map(Object.entries(copies).map(([threadId, copy]) => [ThreadId.make(threadId), copy])),
  });
}

export const encodeOpenedCopies = (copies: OpenedCopies): string =>
  encodeFile({ version: 1, copies: Object.fromEntries(copies) });

export const withOpenedCopy = (
  copies: OpenedCopies,
  threadId: ThreadId,
  copy: OpenedCopy,
): OpenedCopies => new Map([...copies, [threadId, copy]]);
