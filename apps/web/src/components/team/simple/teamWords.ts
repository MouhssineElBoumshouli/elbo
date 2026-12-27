// team-layer: Elbo's word list (team/mockups/slice3/README.md, "Plain words"). Simple mode uses
// these; with it off, upstream's sentences come back, still saying "chat" (elboWords.ts).
import type { ProviderRequestKind } from "@t3tools/contracts/providerPolicy";
import { elboText } from "@t3tools/shared/elboWords";

import { readTeamSimpleModeNow, TEAM_SIMPLE_MODE_DEFAULT, useTeamSimpleMode } from "./simpleMode";

type ApprovalTitles = Readonly<Record<ProviderRequestKind, string>>;

interface AddProjectWords {
  readonly sources: string;
  readonly newHint: string;
  readonly folder: string;
  readonly folderHint: string;
  readonly link: string;
  readonly linkHint: string;
  readonly from: (host: string) => string;
  readonly fromHint: (host: string) => string;
  readonly notReady: string;
  readonly name: string;
  readonly existingHint: string;
  readonly keepCopy: (host: string) => string;
}

/** A null keeps upstream's own translated text at the place that shows it. */
const UPSTREAM = {
  newChat: "New thread",
  newChatIn: "New thread in",
  newChatWithoutProject: "New thread without a project",
  done: "Settled",
  markDone: "Settle thread",
  markDoneShort: "Settle",
  reopen: "Un-settle thread",
  reopenShort: "Un-settle",
  reopening: "Un-settling...",
  missingBaseBranch: "Select a base branch before sending in New worktree mode.",
  findInChat: "Find in current thread",
  copyChat: "Copy thread",
  linkPullRequest: "Link pull request to thread",
  paletteSearch: "Search commands, projects, and threads...",
  paletteChatsGroup: "Threads",
  chatFinished: "Thread completed",
  chatFailed: "Thread failed",
  chatNeedsInput: "Input needed",
  openChat: "Open thread",
  needsYou: "Input",
  notificationsDescription:
    "System alerts when a thread needs input or approval, fails, or hits a usage limit. Applies to this device while Elbo is open.",
  terminalTooltip: "Toggle terminal drawer",
  rightPanelTooltip: "Toggle right panel",
  declineWithFeedback: null as string | null,
  addProject: null as AddProjectWords | null,
  approvalTitles: null as ApprovalTitles | null,
};

const ELBO: typeof UPSTREAM = {
  newChat: "New chat",
  newChatIn: "New chat in",
  newChatWithoutProject: "New chat without a project",
  done: "Done",
  markDone: "Mark as done",
  markDoneShort: "Done",
  reopen: "Not done yet",
  reopenShort: "Reopen",
  reopening: "Reopening...",
  missingBaseBranch: "Pick the branch this chat starts from. It's under ⋯ below the message box.",
  findInChat: "Find in this chat",
  copyChat: "Copy chat",
  linkPullRequest: "Link a pull request to this chat",
  paletteSearch: "Search commands, projects, and chats...",
  paletteChatsGroup: "Chats",
  chatFinished: "Chat finished",
  chatFailed: "Chat failed",
  chatNeedsInput: "A chat needs you",
  openChat: "Open chat",
  needsYou: "Needs you",
  notificationsDescription:
    "Alerts when a chat needs you: a question, an approval, a limit reached or a teammate's choice. Click one to open that chat.",
  terminalTooltip: "Show or hide the terminal",
  rightPanelTooltip: "Show or hide files and tools",
  addProject: {
    sources: "How do you want to start?",
    newHint: "Start an empty one, you only pick a name",
    folder: "Folder on this computer",
    folderHint: "Open a project you already have",
    link: "From a link",
    linkHint: "Download a project from its web address",
    from: (host) => `From ${host}`,
    fromHint: (host) => `Download one of your ${host} projects`,
    notReady: "Set up first",
    name: "Name your project",
    existingHint: "Open a folder, or download a project",
    keepCopy: (host) => `Keep a private copy on ${host}`,
  },
  declineWithFeedback: "Or say no, and tell it what to do instead",
  approvalTitles: {
    command: "Can the AI run this command?",
    "file-change": "Can the AI change this file?",
    "file-read": "Can the AI read this file?",
    permission: "Can the AI do this?",
    "mcp-elicitation": "Can the AI use this app?",
  },
};

export type TeamWords = typeof UPSTREAM;

const ADVANCED = Object.fromEntries(
  Object.entries(UPSTREAM).map(([key, text]) => [
    key,
    typeof text === "string" ? elboText(text) : text,
  ]),
) as TeamWords;

/** Upstream's own tests look for upstream's words; they are the ones that change the default. */
const advancedWords = (): TeamWords => (TEAM_SIMPLE_MODE_DEFAULT.on ? ADVANCED : UPSTREAM);

export function useTeamWords(): TeamWords {
  return useTeamSimpleMode() ? ELBO : advancedWords();
}

/** For code outside React; does not follow a later switch. */
export const teamWordsNow = (): TeamWords => (readTeamSimpleModeNow() ? ELBO : advancedWords());

export const CHANGES = "Changes";
export const CHANGES_TOOLTIP = "Show or hide what changed";
export const DETAILS = "Details";
export const DETAILS_TOOLTIP = "Show or hide details about this chat";
export const STOPPED = "Stopped";

/** Why a chat stopped, without the one reason that only says how early it was. */
export const teamStopReason = (reason: string | null): string | null =>
  reason === "Run interrupted before provider start" ? null : reason;

/** A command palette group label in plain words ("Threads" → "Chats"). */
export function teamGroupLabel(label: string, words: TeamWords): string {
  if (label === "Threads") return words.paletteChatsGroup;
  if (label === "Recent Threads") return `Recent ${words.paletteChatsGroup.toLowerCase()}`;
  return label;
}

/** "Codex · Luna" from the AI's name and the model's short name ("6 Luna"), without its version. */
export function teamPlainModelLabel(aiName: string, modelShortName: string): string {
  const model = modelShortName.replace(/^[\d.]+\s+/, "");
  return model.toLowerCase().startsWith(aiName.toLowerCase()) ? model : `${aiName} · ${model}`;
}
