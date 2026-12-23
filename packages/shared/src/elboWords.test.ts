import { expect, it } from "vite-plus/test";

import { elboCatalog } from "./elboWords.ts";

const say = (content: unknown, locale = "en") => elboCatalog({ key: content }, locale).key;

it.each([
  ["Continue threads after restarts", "Continue chats after restarts"],
  ["Hand off thread to a git worktree", "Hand off chat to a project copy"],
  ["New worktree", "New project copy"],
  ["Read a T3 thread", "Read an Elbo chat"],
  ["Un-settle thread", "Not done yet"],
  [
    "Ask before deleting a thread and its chat history.",
    "Ask before deleting a chat and its history.",
  ],
])("says %j as %j", (upstream, elbo) => {
  expect(say(upstream)).toBe(elbo);
});

it.each([
  "Sign in to T3 Connect",
  "Link T3 Chat",
  "Send this report to the T3 team?",
  "Import from t3.json",
  "Write it from the start, such as D:\\worktrees or ~/worktrees.",
])("leaves %j", (text) => {
  expect(say(text)).toBe(text);
});

it("changes the text around a placeholder, never the placeholder or a command", () => {
  expect(
    say([
      ["threads", "plural", { one: [["threads"], " thread"], other: [["threads"], " threads"] }],
      " in ",
      { t: "code", i: 1, c: "thread" },
      { i: 2, c: ["the ", ["thread"], " worktree"] },
    ]),
  ).toEqual([
    ["threads", "plural", { one: [["threads"], " chat"], other: [["threads"], " chats"] }],
    " in ",
    { t: "code", i: 1, c: "thread" },
    { i: 2, c: ["the ", ["thread"], " project copy"] },
  ]);
});

it("finds a setting by the old word and the new one", () => {
  expect(say("default workspace mode draft local worktree")).toMatch(/worktree .*project copy/);
});

it("leaves other languages alone", () => {
  expect(say("Thread", "de")).toBe("Thread");
});
