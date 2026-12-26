import "~/index.css";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentServerConfig } from "@t3tools/client-runtime/connection";
import { EnvironmentId, ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { DEFAULT_CLIENT_SETTINGS } from "@t3tools/contracts/settings";
import { NO_SIDEBAR_PROFILES, type SidebarProfiles } from "@t3tools/contracts/sidebarProfiles";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { render } from "../../../../test/render";
import { PROFILE_COLORS } from "./profileLook";
import { __setClientSettingsForTests, getClientSettings } from "~/hooks/useSettings";
import { useHandleNewThread } from "~/hooks/useHandleNewThread";
import { useThreadRouteTarget } from "~/hooks/useThreadRouteTarget";
import { useProjects, useQuietThreadShells, useServerConfigs } from "~/state/entities";
import { usePrimaryEnvironmentId } from "~/state/environments";
import { makeThreadFixture } from "~/test-fixtures";
import { applyThemePalette } from "~/themePalette";
import type { Project } from "~/types";

import { useOpenChats } from "./openChatsStore";
import { useProfileDialog } from "./profileStore";
import Sidebar from "../../Sidebar";
import { SidebarProvider } from "../../ui/sidebar";

const { sortMock } = vi.hoisted(() => ({ sortMock: vi.fn() }));
vi.mock("~/state/teamPlanning", () => ({
  teamPlanning: { sortChats: { label: "sort" }, sendChatCopy: { label: "send-copy" } },
}));
vi.mock("~/state/use-atom-command", async (original) => {
  const actual = await original<typeof import("~/state/use-atom-command")>();
  return {
    ...actual,
    useAtomCommand: (command: { label?: string }, options: never) =>
      command.label === "sort" || command.label === "send-copy"
        ? sortMock
        : actual.useAtomCommand(command as never, options),
  };
});
vi.mock("~/state/entities", { spy: true });
vi.mock("~/state/environments", { spy: true });
vi.mock("~/hooks/useHandleNewThread", { spy: true });
vi.mock("~/hooks/useThreadRouteTarget", { spy: true });
vi.mock("~/state/session", { spy: true });
vi.mock("../../sidebar/SidebarChrome", () => ({
  SidebarChromeHeader: () => null,
  SidebarChromeFooter: () => null,
}));

const local = EnvironmentId.make("local");
const project = (id: string, scratch = false): Project => ({
  id: ProjectId.make(id),
  environmentId: local,
  title: id,
  workspaceRoot: `/projects/${id}`,
  repositoryIdentity: null,
  defaultModelSelection: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  scripts: [],
  ...(scratch ? { isScratch: true as const } : {}),
});
const ago = (hours: number) =>
  new Date(Date.parse("2026-12-19T12:00:00Z") - hours * 3_600_000).toISOString();
const chat = (id: string, title: string, hours: number, projectId = "scratch", extra = {}) =>
  makeThreadFixture({
    environmentId: local,
    id: ThreadId.make(id),
    projectId: ProjectId.make(projectId),
    title,
    createdAt: ago(hours),
    updatedAt: ago(hours),
    ...extra,
  });
const threads = [
  chat("hop", "Hopfield TSP Motion Deck", 26),
  chat("hop2", "Hopfield TSP Presentation Motion Deck", 120),
  chat("cross", "Understand Cross-Validation Project Requirements", 2),
  chat("att", "AI Attention Explained for Class", 72),
  chat("excel", "Analyze Excel Delivery Delays", 50),
  chat("hack", "Buildable Blue Tech Hackathon Idea", 75),
  chat("pot", "Edit Blender Pot Object", 3, "scratch", { hasPendingApprovals: true }),
  chat("movie", "Guess the Movie Shorts Channel", 1),
  chat("diet", "Weight Gain Diet", 1),
  chat("elbo", "Elbo Official Development", 1, "Elbo"),
];
const place = (profileId: string, groupId: string | null = null) => ({ profileId, groupId });
const sorted: SidebarProfiles = {
  profiles: [
    { id: "s", name: "School", icon: "cap", color: "blue" },
    { id: "p", name: "Personal", icon: "home", color: "orange" },
    { id: "w", name: "Work", icon: "case", color: "green" },
    { id: "b", name: "Business", icon: "shop", color: "amber" },
  ],
  groups: [
    { id: "opt", name: "Optimization class", profileId: "s" },
    { id: "ml", name: "Machine learning", profileId: "s" },
    { id: "vid", name: "Videos", profileId: "p" },
  ],
  projects: { "local:Elbo": "b" },
  chats: {
    "local:hop": place("s", "opt"),
    "local:hop2": place("s", "opt"),
    "local:cross": place("s", "ml"),
    "local:att": place("s", "ml"),
    "local:excel": place("s"),
    "local:hack": place("s"),
    "local:pot": place("p"),
    "local:movie": place("p", "vid"),
  },
  current: "s",
  inviteDismissed: false,
};

const look = (appearance: "light" | "dark") => {
  applyThemePalette("elbo", appearance);
  document.documentElement.classList.toggle("dark", appearance === "dark");
};
const setUp = async (sidebarProfiles: SidebarProfiles) => {
  const previous = getClientSettings();
  __setClientSettingsForTests({ ...DEFAULT_CLIENT_SETTINGS, sidebarProfiles });
  localStorage.clear();
  useProfileDialog.setState({ dialog: null });
  vi.clearAllMocks();
  await page.viewport(900, 820);
  look("light");
  vi.mocked(useProjects).mockReturnValue([project("scratch", true), project("Elbo")]);
  vi.mocked(useQuietThreadShells).mockReturnValue(threads);
  vi.mocked(usePrimaryEnvironmentId).mockReturnValue(local);
  vi.mocked(useServerConfigs).mockReturnValue(
    new Map([[local, { environment: { capabilities: {} } } as unknown as EnvironmentServerConfig]]),
  );
  vi.mocked(useThreadRouteTarget).mockReturnValue(null);
  vi.mocked(useHandleNewThread).mockReturnValue({
    activeDraftThread: null,
    activeThread: null,
    defaultProjectRef: null,
    defaultProjectFallbackReady: true,
    handleNewThread: vi.fn().mockResolvedValue(null),
    routeDraftId: null,
    routeThreadRef: null,
  });
  return { [Symbol.dispose]: () => __setClientSettingsForTests(previous) };
};

const tree = () => (
  <>
    <SidebarProvider>
      <div className="flex h-[780px] w-[288px] flex-col bg-sidebar text-sidebar-foreground">
        <Sidebar routeReveal={{ observedKey: null, pendingKey: null }} />
      </div>
    </SidebarProvider>
  </>
);
const profiles = () => getClientSettings().sidebarProfiles;

it("shows one profile at a time, and leads to a chat that waits in another", async () => {
  using _settings = await setUp(sorted);
  await using screen = await render(tree());
  await expect.element(screen.getByText("Optimization class")).toBeVisible();
  await expect.element(screen.getByText("Other chats")).toBeVisible();
  expect(screen.getByText("Guess the Movie Shorts Channel").query()).toBeNull();

  await userEvent.click(screen.getByRole("button", { name: "1 chat needs you in Personal" }));
  await expect.element(screen.getByText("Edit Blender Pot Object")).toBeVisible();
  expect(screen.getByText("Edit Blender Pot Object").elements()).toHaveLength(1);
  expect(profiles().current).toBe("p");
  await expect.element(screen.getByText("Needs you", { exact: true })).toBeVisible();
  const tinted = document.querySelector('[style*="--contrast-sidebar-row-active"]');
  expect(tinted?.getAttribute("style")).toContain(PROFILE_COLORS.orange!.value);
  look("dark");

  await userEvent.click(screen.getByRole("button", { name: /^Profile:/ }));
  await userEvent.click(screen.getByRole("menuitem", { name: /^Everything/ }));
  await expect.element(screen.getByText("Not in a profile")).toBeVisible();
  await expect.element(screen.getByText("Weight Gain Diet")).toBeVisible();
});

it("searches every profile", async () => {
  using _settings = await setUp(sorted);
  await using screen = await render(tree());
  await userEvent.fill(screen.getByRole("combobox", { name: "Search threads" }), "movie");
  await expect
    .element(screen.getByRole("option").getByText("Guess the Movie Shorts Channel"))
    .toBeVisible();
});

it("opens the profile of the chat that opens, and files a chat started here", async () => {
  using _settings = await setUp(sorted);
  const routed = scopeThreadRef(local, ThreadId.make("movie"));
  vi.mocked(useThreadRouteTarget).mockReturnValue({ kind: "server", threadRef: routed });
  await using screen = await render(tree());
  await vi.waitFor(() => expect(profiles().current).toBe("p"));

  vi.mocked(useQuietThreadShells).mockReturnValue([
    ...threads,
    chat("new", "Brand new", 0, "scratch", { createdAt: "2099-01-01T00:00:00Z" }),
  ]);
  await screen.rerender(tree());
  await vi.waitFor(() => expect(profiles().chats["local:new"]).toEqual(place("p")));
});

it("keeps the profile on screen when a chat is picked from the open chats", async () => {
  using _settings = await setUp(sorted);
  const route = (id: string) =>
    vi.mocked(useThreadRouteTarget).mockReturnValue({
      kind: "server",
      threadRef: scopeThreadRef(local, ThreadId.make(id)),
    });
  useOpenChats.setState({ list: [] });
  route("hop");
  await using screen = await render(tree());
  await expect.poll(() => useOpenChats.getState().list.length).toBe(1);
  expect(screen.getByRole("region", { name: "Open chats" }).query()).toBeNull();
  route("movie");
  await screen.rerender(tree());
  await vi.waitFor(() => expect(profiles().current).toBe("p"));

  const hop = screen.getByRole("button", { name: "Hopfield TSP Motion Deck, School" });
  await userEvent.click(hop);
  route("hop");
  await screen.rerender(tree());
  await expect.element(hop).toHaveAttribute("aria-current", "page");
  expect(profiles().current).toBe("p");

  await userEvent.click(
    screen.getByRole("button", { name: "Take Guess the Movie Shorts Channel off this list" }),
  );
  await expect.poll(() => screen.getByRole("region", { name: "Open chats" }).query()).toBeNull();
});

it("suggests a sorting and moves nothing until it is used", async () => {
  using _settings = await setUp(NO_SIDEBAR_PROFILES);
  sortMock.mockResolvedValue(
    AsyncResult.success({
      places: [
        { key: "local:hop", profile: "School", group: "Optimization class" },
        { key: "local:movie", profile: "Personal", group: "Videos" },
        { key: "Elbo", profile: "Personal", group: null },
      ],
    }),
  );
  await using screen = await render(tree());
  await userEvent.click(screen.getByRole("button", { name: "Set up profiles" }));
  await expect.element(screen.getByRole("button", { name: "Suggest a sorting" })).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Suggest a sorting" }));
  await expect.element(screen.getByText("Check the sorting")).toBeVisible();
  expect(profiles()).toBe(NO_SIDEBAR_PROFILES);

  await userEvent.click(screen.getByRole("button", { name: "Use this sorting" }));
  await expect.element(screen.getByRole("button", { name: /^Profile: School/ })).toBeVisible();
  expect(profiles().profiles.map(({ name }) => name)).toEqual(["School", "Personal"]);
  expect(
    profiles()
      .groups.map(({ name }) => name)
      .toSorted(),
  ).toEqual(["Optimization class", "Videos"]);
});

it("makes a profile", async () => {
  using _settings = await setUp(sorted);
  await using screen = await render(tree());
  await userEvent.click(screen.getByRole("button", { name: /^Profile:/ }));
  await userEvent.click(screen.getByRole("menuitem", { name: "New profile…" }));
  await userEvent.fill(screen.getByRole("textbox", { name: "Name" }), "Freelance");
  await userEvent.click(screen.getByRole("button", { name: "Make profile" }));
  await vi.waitFor(() => expect(profiles().profiles.at(-1)?.name).toBe("Freelance"));
  expect(profiles().current).toBe(profiles().profiles.at(-1)?.id);
});
