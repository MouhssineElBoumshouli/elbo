import { TeamId, TeamMemberId } from "@t3tools/contracts/team";
import { expect, it, vi } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import "~/index.css";
import { render } from "../../../../test/render";

vi.mock("~/state/teamFeed", () => ({ teamFeed: { note: { label: "note" } } }));
vi.mock("~/state/use-atom-command", () => ({ useAtomCommand: () => vi.fn() }));

import { GuestShareFailure, InviteTeammateButtons } from "./GuestInvite";

const AT = "2026-12-21T10:00:00.000Z";
const teamId = TeamId.make("team-1");
const SARA = TeamMemberId.make("sara");

it("tells the owner Tailscale is missing, with where to get it", async () => {
  await using screen = await render(
    <GuestShareFailure
      failure={{
        message:
          "To invite someone, this computer needs Tailscale (free). Install it, sign in, then try again. The person you invite doesn't need it.",
        helpUrl: "https://tailscale.com/download",
      }}
    />,
  );
  await expect.element(screen.getByRole("alert")).toBeVisible();
  await expect.element(screen.getByText(/this computer needs Tailscale/)).toBeVisible();
  await expect
    .element(screen.getByRole("link", { name: "tailscale.com/download" }))
    .toHaveAttribute("href", "https://tailscale.com/download");
});

it("sends the link to a teammate once, under the warning about team notes", async () => {
  const onSend = vi.fn(async () => true);
  await using screen = await render(
    <InviteTeammateButtons
      recipients={[{ memberId: SARA, teamId, displayName: "Sara", role: "member", lastSeenAt: AT }]}
      onSend={onSend}
    />,
  );
  await expect
    .element(screen.getByText(/Anyone who can see this project's team notes/))
    .toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Send the link to Sara" }));
  expect(onSend).toHaveBeenCalledWith(SARA);
  await expect.element(screen.getByRole("button", { name: "Sent to Sara" })).toBeDisabled();
});
