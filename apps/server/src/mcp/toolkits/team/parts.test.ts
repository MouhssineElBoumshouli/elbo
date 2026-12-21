import {
  EnvironmentId,
  OrchestrationV2ThreadLaunchWorkspaceStrategy,
  TeamMemberId,
  type TeamTask,
  ThreadId,
} from "@t3tools/contracts";
import * as Schema from "effect/Schema";
import { expect, it } from "vite-plus/test";

import { checkAssignPart, type PartViewer, partsStartIn, teamParts } from "./parts.ts";

const HERE = EnvironmentId.make("here");
const SAM = TeamMemberId.make("sam");
const viewer: PartViewer = { environmentId: HERE, names: new Map([[SAM, "Sam"]]), solo: false };

const task = (title: string, fields: Partial<TeamTask> = {}) =>
  ({
    taskId: `task-${title}`,
    title,
    status: "todo",
    note: null,
    paths: [],
    ownerMemberId: null,
    thread: null,
    createdAt: "2026-12-01T00:00:00.000Z",
    ...fields,
  }) as unknown as TeamTask;

it("lists parts oldest first, with the first message only for parts not started", () => {
  const parts = teamParts(
    [
      task("Poster", { createdAt: "2026-12-03T00:00:00.000Z" }),
      task("Login", {
        status: "in_progress",
        ownerMemberId: SAM,
        note: "From the plan · Week 1",
        thread: { environmentId: HERE, threadId: ThreadId.make("chat-1") },
        createdAt: "2026-12-02T00:00:00.000Z",
      }),
      task("Logo", { status: "done", createdAt: "2026-12-01T00:00:00.000Z" }),
    ],
    viewer,
  );
  expect(parts.map((part) => part.title)).toEqual(["Logo", "Login", "Poster"]);
  expect(parts[1]).toMatchObject({
    owner: "Sam",
    chat: { threadId: "chat-1" },
    detail: "Week 1",
    startMessage: null,
  });
  expect(parts[0]?.startMessage).toBeNull();
  expect(parts[2]?.startMessage?.startsWith("Our task: Poster")).toBe(true);
});

it("leaves out a chat on another computer and an owner it can't name", () => {
  const [part] = teamParts(
    [
      task("Login", {
        ownerMemberId: TeamMemberId.make("left-the-team"),
        thread: { environmentId: EnvironmentId.make("elsewhere"), threadId: ThreadId.make("c") },
      }),
    ],
    viewer,
  );
  expect(part).toMatchObject({ owner: null, chat: null, startMessage: null });
});

it("asks a solo part's chat for no pull request", () => {
  const [part] = teamParts([task("Login")], { ...viewer, solo: true });
  expect(part?.startMessage).not.toContain("pull request");
});

it("links a part that is open and free to a chat in the same project", () => {
  const login = task("Login");
  for (const linked of ["none", "the same chat", "a deleted chat"] as const) {
    expect(checkAssignPart({ task: login, linked, target: "same project" })).toEqual({
      task: login,
    });
  }
});

it("refuses a missing or done part, a part with a live chat, and a chat elsewhere", () => {
  const refused = (input: Parameters<typeof checkAssignPart>[0]) => {
    const checked = checkAssignPart(input);
    return "refused" in checked ? checked.refused : null;
  };
  const login = task("Login");
  expect(refused({ task: null, linked: "none", target: "same project" })).toContain("team_parts");
  expect(
    refused({ task: task("Login", { status: "done" }), linked: "none", target: "same project" }),
  ).toContain("done already");
  expect(refused({ task: login, linked: "a live chat", target: "same project" })).toContain(
    "already has its own chat",
  );
  expect(refused({ task: login, linked: "none", target: "missing" })).toContain("t3_thread_launch");
  expect(refused({ task: login, linked: "none", target: "other project" })).toContain(
    "another project",
  );
});

const decodeStrategy = Schema.decodeUnknownSync(OrchestrationV2ThreadLaunchWorkspaceStrategy);

it("starts a part's chat in its own copy of the team's main branch", () => {
  const fromRemote = partsStartIn({
    hasOrigin: true,
    originHead: "origin/trunk",
    branch: "feature",
  });
  expect(fromRemote).toEqual({ type: "worktree", baseRef: "origin/trunk", startFromOrigin: true });
  expect(decodeStrategy(fromRemote)).toEqual(fromRemote);
  expect(partsStartIn({ hasOrigin: true, originHead: null, branch: null })).toMatchObject({
    baseRef: "origin/main",
  });
});

it("starts from the checkout's branch without a remote, and nowhere without a branch", () => {
  const local = partsStartIn({ hasOrigin: false, originHead: null, branch: "main" });
  expect(decodeStrategy(local)).toEqual({ type: "worktree", baseRef: "main" });
  expect(partsStartIn({ hasOrigin: false, originHead: null, branch: null })).toBeNull();
});
