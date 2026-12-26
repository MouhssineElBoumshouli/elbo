import { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { TeamId, TeamMemberId } from "@t3tools/contracts/team";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";
import type { TeamNote } from "@t3tools/contracts/teamNotes";
import { expect, it, vi } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import "~/index.css";
import { render } from "../../../test/render";

vi.mock("~/state/teamFeed", () => ({ teamFeed: { note: { label: "note" } } }));
vi.mock("~/state/use-atom-command", () => ({ useAtomCommand: () => vi.fn() }));

import { TeamNeedsYou } from "./TeamNeedsYou";
import { NoteItem } from "./TeamNoteItem";

const environmentId = EnvironmentId.make("local");
const teamId = TeamId.make("team-1");
const ME = TeamMemberId.make("me");
const SARA = TeamMemberId.make("sara");
const AT = "2026-12-21T10:00:00.000Z";

const question: TeamNote = {
  noteId: "q1",
  from: SARA,
  to: ME,
  text: "Which port does the API use in staging?",
  path: null,
  forAgents: false,
  createdAt: AT,
  seenBy: [],
  doneAt: null,
  doneBy: null,
  replies: [],
  decision: null,
  question: { chatTitle: "Fix login" },
  acts: [],
};

const team = (notes: ReadonlyArray<TeamNote>): TeamFeedTeam => ({
  teamId,
  name: "Core",
  solo: false,
  projects: [],
  me: ME,
  members: [
    { memberId: ME, teamId, displayName: "Omar", role: "owner", lastSeenAt: AT },
    { memberId: SARA, teamId, displayName: "Sara", role: "member", lastSeenAt: AT },
  ],
  claims: [],
  tasks: [],
  handoffs: [],
  notes,
  sync: { status: "synced", unshared: false, readAt: null },
});

it("shows a teammate's question under Needs you until it is answered", async () => {
  const openNote = vi.fn();
  const needsYou = (shown: TeamFeedTeam) => (
    <TeamNeedsYou
      team={shown}
      waitingChats={[]}
      openChat={vi.fn()}
      openNote={openNote}
      openPullRequests={vi.fn()}
    />
  );
  await using screen = await render(needsYou(team([question])));
  await expect.element(screen.getByText("Sara asked you a question")).toBeVisible();
  await expect.element(screen.getByText(question.text)).toBeVisible();

  await userEvent.click(screen.getByRole("button", { name: "Answer" }));
  expect(openNote).toHaveBeenCalledWith("q1");

  const answered = { replyId: "r1", by: ME, text: "4000", createdAt: AT };
  await screen.rerender(needsYou(team([{ ...question, replies: [answered] }])));
  await expect.poll(() => screen.getByRole("region", { name: "Needs you" }).query()).toBeNull();
});

it("says which chat asked, and answers it", async () => {
  const act = vi.fn().mockResolvedValue(true);
  await using screen = await render(
    <ul>
      <NoteItem
        environmentId={environmentId}
        note={question}
        team={team([question])}
        pathPrefix=""
        showSeen={false}
        act={act}
      />
    </ul>,
  );
  await expect.element(screen.getByText("Question from Sara's chat “Fix login”")).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Answer" }));
  await userEvent.fill(screen.getByRole("textbox", { name: "Your answer" }), "Port 4000.");
  await userEvent.keyboard("{Enter}");
  await expect
    .poll(() => act.mock.calls[0]?.[0])
    .toEqual({ _tag: "reply", teamId, noteId: "q1", text: "Port 4000." });
});
