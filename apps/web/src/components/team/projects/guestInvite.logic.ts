// team-layer: Elbo's "Invite to this chat" (team/PROJECTS_PLAN.md slice 5), pure.
import { findProjectTeam } from "@t3tools/client-runtime/state/teamMarkers";
import type { ProjectId } from "@t3tools/contracts/baseSchemas";
import {
  GUEST_SHARE_CREATE_HELP_URLS,
  GUEST_SHARE_TTL_MS,
  GuestShareCreateError,
} from "@t3tools/contracts/guestShare";
import type { TeamId, TeamMember } from "@t3tools/contracts/team";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";
import { TEAM_NOTE_LIMITS } from "@t3tools/contracts/teamNotes";
import * as Schema from "effect/Schema";

import { copyRecipients } from "./sendChatCopyMenu.logic";

export const INVITE_TITLE = "Invite to this chat";
export const INVITE_MENU_LABEL = "Invite to this chat…";
export const INVITE_DESCRIPTION =
  "They watch this chat live in their browser. What they type comes to you to send or dismiss. Close the invite to remove them.";
export const INVITE_CLOSE_LABEL = "Close invite";
export const GUEST_LINKS_SETTING_DESCRIPTION =
  "Invite someone to watch a chat live in their browser; you send or dismiss what they type. Invites go through Tailscale Funnel on this computer, which needs Tailscale. Turn it off to end every invite.";
export const INVITE_NOTE_WARNING =
  "Anyone who can see this project's team notes could open the link before them.";

const isCreateError = Schema.is(GuestShareCreateError);

export interface InviteFailure {
  readonly message: string;
  /** Where the owner fixes it, such as Tailscale's download page. */
  readonly helpUrl: string | null;
}

export function inviteFailure(error: unknown): InviteFailure {
  if (isCreateError(error)) {
    return { message: error.message, helpUrl: GUEST_SHARE_CREATE_HELP_URLS[error.reason] ?? null };
  }
  return {
    message: error instanceof Error ? error.message : "Could not create an invite.",
    helpUrl: null,
  };
}

const LINK_HOURS = GUEST_SHARE_TTL_MS / (60 * 60 * 1000);

/** The note a teammate gets; the title is shortened so the link always fits. */
export function inviteNoteText(title: string, url: string): string {
  const text = (shown: string) =>
    `Join my chat "${shown}" live: ${url} (works for ${LINK_HOURS} hours).`;
  const room = TEAM_NOTE_LIMITS.text - text("").length;
  if (title.length <= room) return text(title);
  return text(`${title.slice(0, Math.max(0, room - 1)).trimEnd()}…`);
}

/** Who the link can be sent to as a team note: teammates other than me, in a team project only. */
export function inviteRecipients(
  teams: ReadonlyArray<TeamFeedTeam>,
  projectId: ProjectId,
): { readonly teamId: TeamId; readonly members: ReadonlyArray<TeamMember> } | null {
  const team = findProjectTeam(teams, projectId)?.team;
  const members = copyRecipients(teams, projectId);
  return team === undefined || members.length === 0 ? null : { teamId: team.teamId, members };
}
