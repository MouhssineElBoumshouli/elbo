import "~/index.css";
import { EnvironmentId, ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { TeamId, TeamMemberId } from "@t3tools/contracts/team";
import type { TeamChatCopySummary } from "@t3tools/contracts/teamChatCopy";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { render } from "../../../../test/render";

const { openChatCopyMock, newThreadMock, copiesState, SENT_AT } = vi.hoisted(() => ({
  SENT_AT: "2026-12-21T10:00:00.000Z",
  openChatCopyMock: vi.fn(),
  newThreadMock: vi.fn(),
  copiesState: { copies: [] as Array<unknown> },
}));

vi.mock("~/state/teamPlanning", () => ({
  teamPlanning: { chatCopies: () => ({}), openChatCopy: {} },
}));
vi.mock("~/state/query", () => ({
  useEnvironmentQuery: (atom: unknown) => ({
    data: atom === null ? null : { copies: copiesState.copies },
    error: null,
  }),
}));
vi.mock("~/state/use-atom-command", () => ({ useAtomCommand: () => openChatCopyMock }));
vi.mock("~/hooks/useHandleNewThread", () => ({ useNewThreadHandler: () => newThreadMock }));
vi.mock("~/components/team/teamRelativeTime", () => ({
  teamRelativeTime: (iso: string) => (iso === SENT_AT ? "2h ago" : ""),
}));

import { SharedWithYou } from "./SharedWithYou";

const environmentId = EnvironmentId.make("local");
const projectId = ProjectId.make("shop");
const teamId = TeamId.make("team-1");
const team = (solo: boolean): TeamFeedTeam => ({
  teamId,
  name: "Shop",
  solo,
  projects: [{ projectId, pathPrefix: "" }],
  me: TeamMemberId.make("omar"),
  members: [],
  claims: [],
  tasks: [],
  handoffs: [],
  sync: { status: "synced", unshared: false, readAt: null },
});
const copy = (fields: Partial<TeamChatCopySummary> = {}): TeamChatCopySummary => ({
  copyId: "copy-1",
  fromName: "Sara",
  title: "Fix the login page",
  sentAt: SENT_AT,
  messageCount: 4,
  truncated: false,
  ...fields,
});

it("lists copies sent to me and opens one as a new chat that knows it", async () => {
  copiesState.copies = [copy(), copy({ copyId: "copy-2", title: "Old talk", truncated: true })];
  newThreadMock.mockResolvedValue({ draftId: "draft", threadId: ThreadId.make("new-chat") });
  openChatCopyMock.mockResolvedValue(AsyncResult.success({}));
  await render(
    <SharedWithYou environmentId={environmentId} projectId={projectId} team={team(false)} />,
  );
  await expect.element(page.getByText("Shared with you")).toBeVisible();
  await expect.element(page.getByText("Fix the login page")).toBeVisible();
  await expect.element(page.getByText("from Sara · 2h ago").first()).toBeVisible();
  await expect.element(page.getByText(/earlier messages left out/u)).toBeVisible();
  await userEvent.click(page.getByRole("button", { name: "Open as a new chat" }).first());
  await vi.waitFor(() =>
    expect(openChatCopyMock).toHaveBeenCalledWith({
      environmentId,
      input: { projectId, copyId: "copy-1", threadId: "new-chat" },
    }),
  );
  expect(newThreadMock).toHaveBeenCalledWith(
    { environmentId, projectId },
    {
      branch: null,
      worktreePath: null,
      prompt:
        "Sara shared this chat with me. Tell me briefly where it stands and what is left to do.",
    },
  );
});

it("shows nothing with no copies or in a solo project", async () => {
  copiesState.copies = [];
  const empty = await render(
    <SharedWithYou environmentId={environmentId} projectId={projectId} team={team(false)} />,
  );
  expect(empty.container.textContent).toBe("");
  copiesState.copies = [copy()];
  const solo = await render(
    <SharedWithYou environmentId={environmentId} projectId={projectId} team={team(true)} />,
  );
  expect(solo.container.textContent).toBe("");
});
