import { expect, it } from "vite-plus/test";

import {
  closeChat,
  MAX_OPEN_CHATS,
  neighbourChat,
  openChat,
  type OpenChat,
  readOpenChats,
} from "./openChats.logic";

const keys = (list: ReadonlyArray<OpenChat>) => list.map((entry) => entry.key);
const opened = (...order: string[]) =>
  order.reduce<ReadonlyArray<OpenChat>>((list, key) => openChat(list, key), []);

it("keeps every chat where it is when one is opened again", () => {
  expect(keys(opened("a", "b", "c", "a"))).toEqual(["a", "b", "c"]);
  const list = opened("a", "b");
  expect(openChat(list, "b")).toBe(list);
});

it("lets the chat opened longest ago go when the list is full", () => {
  const names = Array.from({ length: MAX_OPEN_CHATS }, (_, index) => `c${index}`);
  const list = opened(...names, "c0", "new");
  expect(keys(list)).toEqual(["c0", ...names.slice(2), "new"]);
});

it("lets a chat that is gone leave before one still in use", () => {
  const names = Array.from({ length: MAX_OPEN_CHATS }, (_, index) => `c${index}`);
  const list = openChat(opened(...names), "new", (key) => key === "c3" || key === "c4");
  expect(keys(list)).toEqual(["c0", "c1", "c2", ...names.slice(4), "new"]);
});

it("closes a chat", () => {
  expect(keys(closeChat(opened("a", "b"), "a"))).toEqual(["b"]);
});

it("steps through the chats and around the end", () => {
  const list = ["a", "b", "c"];
  expect(neighbourChat(list, "c", 1)).toBe("a");
  expect(neighbourChat(list, "a", -1)).toBe("c");
  expect(neighbourChat(list, "elsewhere", 1)).toBe("a");
  expect(neighbourChat([], null, 1)).toBeNull();
});

it("reads a damaged save as empty", () => {
  expect(readOpenChats("{")).toEqual([]);
  expect(readOpenChats('{"a":1}')).toEqual([]);
  expect(readOpenChats('[{"key":"a","used":1},{"key":2},null]')).toEqual([{ key: "a", used: 1 }]);
});
