import { describe, expect, it } from "vite-plus/test";

import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";

import { teamRailActive, teamSetupNeedsText, teamWaitingText } from "./teamRail";

describe("teamRailActive", () => {
  it.each([
    ["/settings/setup", "setup"],
    ["/settings", "settings"],
    ["/settings/providers", "settings"],
    ["/settings-old", "chats"],
    ["/team", "team"],
    ["/", "chats"],
    ["/draft/abc", "chats"],
    ["/env-1/thread-1", "chats"],
    ["/usage", "chats"],
  ] as const)("%s → %s", (pathname, entry) => {
    expect(teamRailActive(pathname)).toBe(entry);
  });
});

describe("teamSetupNeedsText", () => {
  it("counts only rows waiting for the person", () => {
    expect(
      teamSetupNeedsText([
        { state: "ready" },
        { state: "needsAction" },
        { state: "off" },
        { state: "info" },
        { state: "checking" },
        { state: "needsAction" },
      ]),
    ).toBe("2 things need you");
    expect(teamSetupNeedsText([{ state: "ready" }, { state: "info" }])).toBeUndefined();
  });
});

describe("teamWaitingText", () => {
  const note = (noteId: string, fields: object) => ({
    noteId,
    from: "sara",
    to: "me",
    doneAt: null,
    seenBy: [],
    replies: [],
    decision: null,
    acts: [],
    ...fields,
  });
  const team = (notes: ReadonlyArray<object>) =>
    ({ me: "me", solo: false, notes }) as unknown as TeamFeedTeam;

  it("counts a new note once, and a question until it is answered", () => {
    expect(teamWaitingText(team([]))).toBeNull();
    expect(teamWaitingText(team([note("a", {}), note("b", { to: null })]))).toBe(
      "2 new notes for you",
    );
    expect(teamWaitingText(team([note("a", { seenBy: ["me"] })]))).toBeNull();
    const question = { question: { threadId: "t" }, seenBy: ["me"] };
    expect(teamWaitingText(team([note("q", question)]))).toBe("1 question for you");
    expect(teamWaitingText(team([note("q", { ...question, replies: [{ by: "me" }] })]))).toBeNull();
  });
});
