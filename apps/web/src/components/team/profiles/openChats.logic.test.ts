import { describe, expect, it } from "vite-plus/test";

import {
  closeChat,
  MAX_OPEN_CHATS,
  neighbourChat,
  openChat,
  type OpenChat,
  readOpenChats,
  twinHint,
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

describe("twinHint", () => {
  const chat = (title: string, project: string | null, age = "1d ago") => ({ title, project, age });

  it("says nothing for a title no other open chat has", () => {
    const only = chat("Fix the quiz", "quiz");
    expect(twinHint(only, [only, chat("Add a page", "quiz")])).toBeNull();
  });

  it("names the project when the same title is open in two projects", () => {
    const one = chat("Fix the quiz", "history");
    const two = chat("Fix the quiz", "maths");
    expect([one, two].map((c) => twinHint(c, [one, two]))).toEqual(["history", "maths"]);
  });

  it("falls back to the age when the project is the same or there is none", () => {
    const pair = [chat("Hello", "quiz", "1d ago"), chat("Hello", "quiz", "5d ago")];
    expect(pair.map((c) => twinHint(c, pair))).toEqual(["1d ago", "5d ago"]);
    const loose = [chat("Hello", null, "2d ago"), chat("Hello", "quiz")];
    expect(loose.map((c) => twinHint(c, loose))).toEqual(["2d ago", "quiz"]);
  });
});
