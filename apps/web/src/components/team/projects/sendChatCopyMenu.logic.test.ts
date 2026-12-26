import { ProjectId } from "@t3tools/contracts/baseSchemas";
import { TeamId, TeamMemberId } from "@t3tools/contracts/team";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";
import { expect, it } from "vite-plus/test";

import { copyRecipients, pickedRecipient, sendCopyMenuItems } from "./sendChatCopyMenu.logic";

const AT = "2026-12-21T10:00:00.000Z";
const teamId = TeamId.make("team-1");
const projectId = ProjectId.make("shop");
const OMAR = TeamMemberId.make("omar");
const SARA = TeamMemberId.make("sara");
const team = (fields: Partial<TeamFeedTeam> = {}): TeamFeedTeam => ({
  teamId,
  name: "Shop",
  solo: false,
  projects: [{ projectId, pathPrefix: "" }],
  me: OMAR,
  members: [
    { memberId: OMAR, teamId, displayName: "Omar", role: "owner", lastSeenAt: AT },
    { memberId: SARA, teamId, displayName: "Sara", role: "member", lastSeenAt: AT },
  ],
  claims: [],
  tasks: [],
  handoffs: [],
  sync: { status: "synced", unshared: false, readAt: null },
  ...fields,
});

it("offers every teammate but me, in a submenu", () => {
  const recipients = copyRecipients([team()], projectId);
  expect(recipients.map((member) => member.displayName)).toEqual(["Sara"]);
  expect(sendCopyMenuItems(recipients)).toEqual([
    {
      id: "team-copy:menu",
      label: "Send a copy to…",
      icon: "copy",
      separatorBefore: true,
      children: [{ id: "team-copy:to:sara", label: "Sara" }],
    },
  ]);
  expect(pickedRecipient("team-copy:to:sara", recipients)?.displayName).toBe("Sara");
  expect(pickedRecipient("team-copy:menu", recipients)).toBeNull();
});

it("offers nothing outside a team project, or with no one else in it", () => {
  expect(copyRecipients([team({ solo: true })], projectId)).toEqual([]);
  expect(copyRecipients([team()], ProjectId.make("other"))).toEqual([]);
  expect(copyRecipients([team({ me: null })], projectId)).toEqual([]);
  expect(sendCopyMenuItems(copyRecipients([team({ members: [] })], projectId))).toEqual([]);
});
