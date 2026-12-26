import { EnvironmentId, ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { TeamId, TeamMemberId, type TeamTask } from "@t3tools/contracts/team";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import "~/index.css";
import { render } from "../../../../test/render";

const { taskMock, latestMock, newThreadMock, navigateMock } = vi.hoisted(() => ({
  taskMock: vi.fn(),
  latestMock: vi.fn(),
  newThreadMock: vi.fn(),
  navigateMock: vi.fn(),
}));

vi.mock("~/state/teamFeed", () => ({ teamFeed: { task: { label: "task" } } }));
vi.mock("~/state/teamPlanning", () => ({ teamPlanning: { latest: { label: "latest" } } }));
vi.mock("~/state/use-atom-command", () => ({
  useAtomCommand: (command: { label: string }) =>
    command.label === "task" ? taskMock : latestMock,
}));
vi.mock("~/hooks/useHandleNewThread", () => ({ useNewThreadHandler: () => newThreadMock }));
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  useNavigate: () => navigateMock,
}));

import { TeamNeedsYou } from "../TeamNeedsYou";
import { TeamPeople } from "../TeamPeople";
import { TeamTaskBoard } from "./TeamTaskBoard";

const environmentId = EnvironmentId.make("local");
const projectId = ProjectId.make("scan");
const ME = TeamMemberId.make("me");
const SARA = TeamMemberId.make("sara");
const AT = "2026-12-20T10:00:00.000Z";
const teamId = TeamId.make("team-1");

const task = (title: string, fields: Partial<TeamTask>) =>
  ({
    taskId: title,
    teamId,
    title,
    status: "todo",
    note: null,
    paths: [],
    ownerMemberId: null,
    thread: null,
    createdAt: AT,
    updatedAt: AT,
    ...fields,
  }) as TeamTask;

const saraThread = {
  environmentId: EnvironmentId.make("sara-pc"),
  threadId: ThreadId.make("export"),
};
const team = (fields: Partial<TeamFeedTeam>): TeamFeedTeam => ({
  teamId,
  name: "Scan2Blend",
  solo: false,
  projects: [{ projectId, pathPrefix: "" }],
  me: ME,
  members: [
    { memberId: ME, teamId, displayName: "Omar", role: "owner", lastSeenAt: AT },
    { memberId: SARA, teamId, displayName: "Sara", role: "member", lastSeenAt: AT },
  ],
  claims: [],
  tasks: [],
  handoffs: [],
  sync: { status: "synced", unshared: false, readAt: null },
  ...fields,
});

const full = team({
  tasks: [
    task("Write the README", { ownerMemberId: ME, note: "From the plan · Week 1 · 2 h" }),
    task("Test on three rooms", {}),
    task("Clean up the mesh", {
      status: "in_progress",
      ownerMemberId: ME,
      thread: { environmentId, threadId: ThreadId.make("mesh") },
    }),
    task("Export to Blender", {
      status: "in_review",
      ownerMemberId: SARA,
      thread: saraThread,
    }),
  ],
  doneTasks: [task("Camera calibration", { status: "done", ownerMemberId: ME })],
  claims: [
    {
      claimId: "c1",
      teamId,
      memberId: SARA,
      thread: saraThread,
      paths: ["export/blender.py"],
      note: null,
      branch: "export",
      pullRequest: {
        number: 3,
        state: "open",
        draft: false,
        checks: "passing",
        mergeable: true,
        approved: false,
        size: 40,
      },
      claimedAt: AT,
      releasedAt: null,
    } as unknown as TeamFeedTeam["claims"][number],
  ],
});

const openChat = vi.fn();
const openPullRequests = vi.fn();
const board = (shown: TeamFeedTeam) => (
  <div className="flex w-[1000px] flex-col gap-4 bg-background p-4 text-foreground">
    <TeamNeedsYou
      team={shown}
      waitingChats={shown.tasks.length === 0 ? [] : [{ id: "mesh", title: "Clean up the mesh" }]}
      openChat={openChat}
      openNote={vi.fn()}
      openPullRequests={openPullRequests}
    />
    <TeamTaskBoard
      environmentId={environmentId}
      projectId={projectId}
      team={shown}
      chats={new Map([["mesh", { id: "mesh", working: false, awaitsYou: true }]])}
      openChat={openChat}
      openPullRequests={openPullRequests}
    />
    <TeamPeople team={shown} pathPrefix="" />
  </div>
);

const showBoard = async (shown: TeamFeedTeam) => {
  vi.clearAllMocks();
  taskMock.mockResolvedValue(AsyncResult.success({}));
  latestMock.mockResolvedValue(AsyncResult.success({ runId: null }));
  await page.viewport(1040, 820);
  return render(board(shown));
};

it("starts a task in a chat that already knows it", async () => {
  await using screen = await showBoard(full);
  newThreadMock.mockResolvedValue({ draftId: "draft", threadId: "thread-new" });
  await userEvent.click(screen.getByRole("button", { name: "Start", exact: true }));

  await expect.poll(() => taskMock.mock.calls.length).toBe(1);
  expect(newThreadMock.mock.calls[0]?.[1].prompt).toContain("Our task: Write the README");
  expect(taskMock).toHaveBeenCalledWith({
    environmentId,
    input: {
      _tag: "start",
      teamId,
      taskId: "Write the README",
      thread: { environmentId, threadId: "thread-new" },
    },
  });
});

it("takes, moves and reviews tasks, and answers the waiting chat", async () => {
  await using screen = await showBoard(full);
  const inputs = () => taskMock.mock.calls.map(([call]) => call.input);

  await userEvent.click(screen.getByRole("button", { name: "Take it" }));
  await expect
    .poll(inputs)
    .toEqual([{ _tag: "change", teamId, taskId: "Test on three rooms", ownerMemberId: ME }]);
  await userEvent.click(screen.getByRole("button", { name: 'Change "Write the README"' }));
  await userEvent.click(page.getByRole("menuitem", { name: "Give to Sara" }));
  await expect
    .poll(() => inputs()[1])
    .toEqual({ _tag: "change", teamId, taskId: "Write the README", ownerMemberId: SARA });

  expect(screen.getByText("Camera calibration").query()).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Done (1)" }));
  await expect.element(screen.getByText("Camera calibration")).toBeVisible();

  await userEvent.click(screen.getByRole("button", { name: "Review" }).first());
  expect(openPullRequests).toHaveBeenCalledOnce();
  await userEvent.click(screen.getByRole("button", { name: "Answer" }).first());
  expect(openChat).toHaveBeenCalledWith("mesh");
});

it("changes a task's words without losing that the plan made it", async () => {
  await using screen = await showBoard(full);
  await userEvent.click(screen.getByRole("button", { name: 'Change "Write the README"' }));
  await userEvent.click(page.getByRole("menuitem", { name: "Edit" }));
  const title = screen.getByRole("textbox", { name: "Task", exact: true });
  await expect.element(title).toHaveValue("Write the README");

  await userEvent.fill(title, "x".repeat(161));
  await expect.element(screen.getByText("1 character too long. Shorten it to save.")).toBeVisible();
  await expect.element(screen.getByRole("button", { name: "Save" })).toBeDisabled();

  await userEvent.fill(title, "Write the guide");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await expect
    .poll(() => taskMock.mock.calls[0]?.[0].input)
    .toEqual({
      _tag: "change",
      teamId,
      taskId: "Write the README",
      title: "Write the guide",
      note: "From the plan · Week 1 · 2 h",
      ownerMemberId: ME,
    });
});

it("offers the plan first when there are no tasks, and adds one by hand", async () => {
  await using screen = await showBoard(team({}));
  await userEvent.click(screen.getByRole("button", { name: "Plan it together" }));
  await expect
    .poll(() => navigateMock.mock.calls)
    .toEqual([[{ to: "/plan", search: { environmentId, projectId } }]]);

  await userEvent.click(screen.getByRole("button", { name: "Add task" }));
  await userEvent.fill(screen.getByRole("textbox", { name: "Task", exact: true }), "Record a demo");
  await userEvent.keyboard("{Enter}");
  await expect
    .poll(() => taskMock.mock.calls[0]?.[0].input)
    .toEqual({ _tag: "add", teamId, title: "Record a demo", note: "", ownerMemberId: ME });
});
