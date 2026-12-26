// team-layer: "Send a copy to…" in a chat's menus (PROJECTS_PLAN.md slice 3), pure.
import { findProjectTeam } from "@t3tools/client-runtime/state/teamMarkers";
import type { ProjectId } from "@t3tools/contracts/baseSchemas";
import type { ContextMenuItem } from "@t3tools/contracts/ipc";
import type { TeamMember } from "@t3tools/contracts/team";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";

export type SendCopyMenuId = `team-copy:${string}`;

const TO = "team-copy:to:";

export const isSendCopyMenuId = (id: string | null): id is SendCopyMenuId =>
  id?.startsWith("team-copy:") === true;

/** The teammates a chat of this project can be sent to; none outside a team project. */
export function copyRecipients(
  teams: ReadonlyArray<TeamFeedTeam>,
  projectId: ProjectId,
): ReadonlyArray<TeamMember> {
  const team = findProjectTeam(teams, projectId)?.team;
  if (team === undefined || team.solo || team.me === null) return [];
  return team.members.filter((member) => member.memberId !== team.me);
}

export function sendCopyMenuItems(
  recipients: ReadonlyArray<TeamMember>,
): ReadonlyArray<ContextMenuItem<SendCopyMenuId>> {
  if (recipients.length === 0) return [];
  return [
    {
      id: "team-copy:menu",
      label: "Send a copy to…",
      icon: "copy",
      separatorBefore: true,
      children: recipients.map((member) => ({
        id: `${TO}${member.memberId}` as const,
        label: member.displayName,
      })),
    },
  ];
}

/** The teammate a clicked item sends to, or null for an item that is not one. */
export function pickedRecipient(
  id: SendCopyMenuId,
  recipients: ReadonlyArray<TeamMember>,
): TeamMember | null {
  if (!id.startsWith(TO)) return null;
  const memberId = id.slice(TO.length);
  return recipients.find((member) => member.memberId === memberId) ?? null;
}
