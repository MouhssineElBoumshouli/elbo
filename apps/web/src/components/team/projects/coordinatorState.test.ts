import { expect, it } from "vite-plus/test";

import { coordinatorState, type ProjectChat, projectChatsById } from "./coordinatorState";

const chat = (id: string, fields: Partial<ProjectChat> = {}): ProjectChat => ({
  id,
  title: `Chat ${id}`,
  working: false,
  awaitsYou: false,
  ...fields,
});
const chats = (...list: ReadonlyArray<ProjectChat>) => new Map(list.map((one) => [one.id, one]));

it("has no coordinator until one is stored and its chat exists", () => {
  expect(coordinatorState(null, chats(chat("a")))).toEqual({ kind: "none" });
  expect(coordinatorState("gone", chats(chat("a")))).toEqual({ kind: "none" });
});

it("says whether the coordinator needs you, is working, or waits for your next message", () => {
  const statusOf = (fields: Partial<ProjectChat>) => {
    const state = coordinatorState("c", chats(chat("c", fields)));
    return state.kind === "ready" ? state.status : null;
  };
  expect(statusOf({ working: true, awaitsYou: true })).toBe("Needs you");
  expect(statusOf({ working: true })).toBe("Working");
  expect(statusOf({})).toBe("Ready");
});

it("indexes the page's chats by thread id", () => {
  const byId = projectChatsById([
    { shell: { id: "t1" }, chat: { title: "Login", working: true, awaitsYou: false } },
  ]);
  expect(byId.get("t1")).toEqual({ id: "t1", title: "Login", working: true, awaitsYou: false });
});
