import "~/index.css";
import { EnvironmentId, ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { TeamProjectOverviewResult } from "@t3tools/contracts/teamProjects";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { render } from "../../../../test/render";

const { setCoordinatorMock, newThreadMock, navigateMock } = vi.hoisted(() => ({
  setCoordinatorMock: vi.fn(),
  newThreadMock: vi.fn(),
  navigateMock: vi.fn(),
}));

vi.mock("~/state/teamPlanning", () => ({ teamPlanning: { setCoordinator: {} } }));
vi.mock("~/state/use-atom-command", () => ({ useAtomCommand: () => setCoordinatorMock }));
vi.mock("~/hooks/useHandleNewThread", () => ({ useNewThreadHandler: () => newThreadMock }));
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  useNavigate: () => navigateMock,
}));

import { CoordinatorCard } from "./CoordinatorCard";

const environmentId = EnvironmentId.make("local");
const projectId = ProjectId.make("shop");
const overview = (coordinatorThreadId: string | null): TeamProjectOverviewResult => ({
  goal: null,
  lead: null,
  deadline: null,
  instructions: null,
  decisions: [],
  coordinatorThreadId: coordinatorThreadId === null ? null : ThreadId.make(coordinatorThreadId),
});
const coordinatorChat = {
  id: "coord",
  title: "Where things stand",
  working: false,
  awaitsYou: false,
};

it("offers to start the coordinator, then remembers the new chat as it", async () => {
  newThreadMock.mockResolvedValue({ draftId: "draft", threadId: ThreadId.make("new-chat") });
  setCoordinatorMock.mockResolvedValue(AsyncResult.success(undefined));
  // A stored coordinator whose chat was never sent or was deleted counts as none.
  await render(
    <CoordinatorCard
      environmentId={environmentId}
      projectId={projectId}
      overview={{ kind: "ready", overview: overview("deleted-chat") }}
      chats={new Map()}
    />,
  );
  await expect.element(page.getByText(/it starts a chat for each part/u)).toBeVisible();
  await userEvent.click(page.getByRole("button", { name: "Start the coordinator" }));
  await vi.waitFor(() =>
    expect(setCoordinatorMock).toHaveBeenCalledWith({
      environmentId,
      input: { projectId, threadId: "new-chat" },
    }),
  );
  expect(newThreadMock).toHaveBeenCalledWith(
    { environmentId, projectId },
    {
      branch: null,
      worktreePath: null,
      prompt: "Where does each part of the project stand, and what should we start next?",
    },
  );
});

it("shows the coordinator chat and how it is doing, and opens it", async () => {
  await render(
    <CoordinatorCard
      environmentId={environmentId}
      projectId={projectId}
      overview={{ kind: "ready", overview: overview("coord") }}
      chats={new Map([["coord", { ...coordinatorChat, awaitsYou: true }]])}
    />,
  );
  await expect.element(page.getByText("Where things stand")).toBeVisible();
  await expect.element(page.getByText("Needs you")).toBeVisible();
  await userEvent.click(page.getByRole("button", { name: "Open coordinator" }));
  expect(navigateMock).toHaveBeenCalledWith({
    to: "/$environmentId/$threadId",
    params: { environmentId, threadId: "coord" },
  });
});

it("shows nothing for a solo project or before the page has loaded", async () => {
  for (const state of [null, { kind: "loading" } as const]) {
    const screen = await render(
      <CoordinatorCard
        environmentId={environmentId}
        projectId={projectId}
        overview={state}
        chats={new Map([["coord", coordinatorChat]])}
      />,
    );
    expect(screen.container.textContent).toBe("");
  }
});
