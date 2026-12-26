// team-layer: "Send a copy" (PROJECTS_PLAN.md slice 3), pure. A copy is the text of one chat, kept
// in the team state as `copies/<login>/<environmentId>/<copyId>.json`; TeamChatCopies.ts and
// state/chatCopyFiles.ts read and write it.
import type { OrchestrationV2TurnItem } from "@t3tools/contracts/orchestrationV2";
import {
  TEAM_CHAT_COPY_DAYS,
  TEAM_CHAT_COPY_MAX_CHARS,
  TEAM_STATE_COPIES_DIRECTORY,
  type TeamChatCopyMessage,
  type TeamChatCopySummary,
  TeamStateChatCopy,
} from "@t3tools/contracts/teamChatCopy";
import type { TeamLogin } from "@t3tools/contracts/teamState";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

const DAY_MS = 24 * 60 * 60 * 1000;
const COPY_PATH = new RegExp(
  `^${TEAM_STATE_COPIES_DIRECTORY}/([^/]+)/([^/]+)/([^/]+)\\.json$`,
  "u",
);

const decodeCopy = Schema.decodeUnknownOption(Schema.fromJsonString(TeamStateChatCopy));
const encodeCopy = Schema.encodeSync(Schema.fromJsonString(TeamStateChatCopy));

const chatCopyFolder = (login: string, environmentId: string) =>
  `${TEAM_STATE_COPIES_DIRECTORY}/${login}/${environmentId}/`;

export const chatCopyPath = (login: string, environmentId: string, copyId: string) =>
  `${chatCopyFolder(login, environmentId)}${copyId}.json`;

export const encodeChatCopy = (copy: TeamStateChatCopy): string => encodeCopy(copy);

const isChatCopyExpired = (sentAt: string, nowMs: number) => {
  const sent = Date.parse(sentAt);
  return Number.isNaN(sent) || nowMs - sent > TEAM_CHAT_COPY_DAYS * DAY_MS;
};

/**
 * The user's and the AI's messages of a chat's visible turn items, oldest first. Progress notes
 * between tool calls ("commentary") are left out: the answers carry what was decided.
 */
export function conversationMessages(
  items: ReadonlyArray<OrchestrationV2TurnItem>,
): ReadonlyArray<TeamChatCopyMessage> {
  return items.flatMap((item): ReadonlyArray<TeamChatCopyMessage> => {
    if (item.type === "user_message") {
      return item.text.trim() === "" ? [] : [{ role: "user", text: item.text.trim() }];
    }
    if (item.type === "assistant_message" && item.phase !== "commentary") {
      return item.text.trim() === "" ? [] : [{ role: "assistant", text: item.text.trim() }];
    }
    return [];
  });
}

/**
 * The newest whole messages whose text fits in `maxChars`. When even the newest one is longer,
 * its end is kept: the last thing said is what the teammate needs most.
 */
export function capMessages(
  messages: ReadonlyArray<TeamChatCopyMessage>,
  maxChars: number = TEAM_CHAT_COPY_MAX_CHARS,
): { readonly messages: ReadonlyArray<TeamChatCopyMessage>; readonly truncated: boolean } {
  const kept: Array<TeamChatCopyMessage> = [];
  let used = 0;
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index]!;
    if (used + message.text.length <= maxChars) {
      kept.unshift(message);
      used += message.text.length;
      continue;
    }
    if (kept.length === 0) kept.unshift({ ...message, text: message.text.slice(-maxChars) });
    return { messages: kept, truncated: true };
  }
  return { messages: kept, truncated: false };
}

export function buildChatCopy(input: {
  readonly copyId: string;
  readonly from: TeamLogin;
  readonly fromName: string;
  readonly to: TeamLogin;
  readonly title: string;
  readonly sentAt: string;
  readonly messages: ReadonlyArray<TeamChatCopyMessage>;
}): TeamStateChatCopy {
  const capped = capMessages(input.messages);
  return {
    format: 1,
    copyId: input.copyId,
    from: input.from,
    fromName: input.fromName,
    to: input.to,
    title: input.title,
    sentAt: input.sentAt,
    truncated: capped.truncated,
    messages: capped.messages,
  };
}

/** A copy is trusted only in its sender's own folder, under its own id. */
function readCopy(path: string, contents: string): TeamStateChatCopy | null {
  const match = COPY_PATH.exec(path);
  if (match === null) return null;
  const copy = Option.getOrNull(decodeCopy(contents));
  return copy !== null && copy.from === match[1] && copy.copyId === match[3] ? copy : null;
}

/** Copies in the state tree (path → contents) that parse and have not expired, in no order. */
export function parseChatCopies(
  files: ReadonlyMap<string, string>,
  nowMs: number,
): ReadonlyArray<TeamStateChatCopy> {
  return [...files].flatMap(([path, contents]) => {
    const copy = readCopy(path, contents);
    return copy === null || isChatCopyExpired(copy.sentAt, nowMs) ? [] : [copy];
  });
}

/** This server's copy files to drop: expired ones, and any it can no longer read. */
export function expiredOwnCopyPaths(
  files: ReadonlyMap<string, string>,
  mine: { readonly login: string; readonly environmentId: string },
  nowMs: number,
): ReadonlyArray<string> {
  const folder = chatCopyFolder(mine.login, mine.environmentId);
  return [...files].flatMap(([path, contents]) => {
    if (!path.startsWith(folder)) return [];
    const copy = readCopy(path, contents);
    return copy === null || isChatCopyExpired(copy.sentAt, nowMs) ? [path] : [];
  });
}

/** Copies sent to `me`, newest first. */
export const copiesTo = (copies: ReadonlyArray<TeamStateChatCopy>, me: string) =>
  copies
    .filter((copy) => copy.to === me)
    .toSorted((a, b) => Date.parse(b.sentAt) - Date.parse(a.sentAt));

export const summarizeChatCopy = (copy: TeamStateChatCopy): TeamChatCopySummary => ({
  copyId: copy.copyId,
  fromName: copy.fromName,
  title: copy.title,
  sentAt: copy.sentAt,
  messageCount: copy.messages.length,
  truncated: copy.truncated,
});
