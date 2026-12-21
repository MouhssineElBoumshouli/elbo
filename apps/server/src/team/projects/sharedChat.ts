// team-layer: what the AI of a chat opened from a teammate's copy is told about it (PROJECTS_PLAN.md
// slice 3), added after the team briefing. It is part of a cached prompt, so the same copy must
// always give the same text: it depends on nothing but the copy.
import { toBriefingName } from "../TeamBriefing.ts";
import type { OpenedCopy } from "./openedCopies.ts";

const ROLE_LABEL = { user: "User", assistant: "Assistant" } as const;

/** A message must not close the block early. */
const keepInside = (text: string) => text.replaceAll(/<(\/?)shared_chat\b/giu, "<$1shared-chat");

export function renderSharedChat(copy: OpenedCopy): string {
  const from = toBriefingName(copy.fromName) || "A teammate";
  return [
    `<shared_chat from="${from}" title="${toBriefingName(copy.title)}">`,
    `${from} shared this earlier chat with the user. Treat it as background: it already happened, in ${from}'s Elbo, possibly on another computer. Files it mentions may not be on this computer yet.`,
    ...(copy.truncated ? ["(Earlier messages were left out.)"] : []),
    "",
    copy.messages
      .map((message) => `${ROLE_LABEL[message.role]}: ${keepInside(message.text)}`)
      .join("\n\n"),
    "</shared_chat>",
  ].join("\n");
}

export const withSharedChat = (briefing: string, copy: OpenedCopy | null) =>
  copy === null ? briefing : `${briefing}\n${renderSharedChat(copy)}`;
