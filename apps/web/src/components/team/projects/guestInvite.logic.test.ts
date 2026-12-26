import { ProjectId } from "@t3tools/contracts/baseSchemas";
import { GuestShareCreateError } from "@t3tools/contracts/guestShare";
import { TeamId, TeamMemberId } from "@t3tools/contracts/team";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";
import { TEAM_NOTE_LIMITS } from "@t3tools/contracts/teamNotes";
import { expect, it } from "vite-plus/test";

import { inviteFailure, inviteNoteText, inviteRecipients } from "./guestInvite.logic";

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

it("explains a missing Tailscale with the download link", () => {
  expect(inviteFailure(new GuestShareCreateError({ reason: "tailscale_missing" }))).toEqual({
    message:
      "To invite someone, this computer needs Tailscale (free). Install it, sign in, then try again. The person you invite doesn't need it.",
    helpUrl: "https://tailscale.com/download",
  });
  expect(inviteFailure(new GuestShareCreateError({ reason: "tailscale_funnel_off" })).helpUrl).toBe(
    "https://login.tailscale.com/admin/acls",
  );
  expect(inviteFailure(new GuestShareCreateError({ reason: "tailscale_stopped" })).helpUrl).toBe(
    null,
  );
  expect(inviteFailure("boom")).toEqual({ message: "Could not create an invite.", helpUrl: null });
});

it("writes the note with the link, shortening a long title so it fits", () => {
  const url = "https://laptop.tail1234.ts.net:8443/guest#abc.def";
  expect(inviteNoteText("Fix login", url)).toBe(
    `Join my chat "Fix login" live: ${url} (works for 24 hours).`,
  );
  const long = inviteNoteText("x".repeat(600), url);
  expect(long.length).toBeLessThanOrEqual(TEAM_NOTE_LIMITS.text);
  expect(long).toContain(url);
});

it("offers teammates other than me, only in a team project", () => {
  expect(inviteRecipients([team()], projectId)).toEqual({
    teamId,
    members: [team().members[1]],
  });
  expect(inviteRecipients([team({ solo: true })], projectId)).toBeNull();
  expect(inviteRecipients([team()], ProjectId.make("other"))).toBeNull();
  expect(inviteRecipients([], projectId)).toBeNull();
});
