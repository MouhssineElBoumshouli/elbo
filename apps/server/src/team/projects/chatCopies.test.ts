import type { OrchestrationV2TurnItem } from "@t3tools/contracts/orchestrationV2";
import type { TeamLogin } from "@t3tools/contracts/teamState";
import * as DateTime from "effect/DateTime";
import { describe, expect, it } from "vite-plus/test";

import {
  buildChatCopy,
  capMessages,
  chatCopyPath,
  conversationMessages,
  copiesTo,
  encodeChatCopy,
  expiredOwnCopyPaths,
  parseChatCopies,
} from "./chatCopies.ts";

const NOW = Date.parse("2026-12-21T12:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;
const iso = (ms: number) => DateTime.formatIso(DateTime.makeUnsafe(ms));
const login = (value: string) => value as TeamLogin;

const copy = (overrides: { copyId: string; from?: string; to?: string; sentAt?: string }) =>
  buildChatCopy({
    copyId: overrides.copyId,
    from: login(overrides.from ?? "sara"),
    fromName: "Sara",
    to: login(overrides.to ?? "omar"),
    title: "Fix login",
    sentAt: overrides.sentAt ?? iso(NOW - DAY),
    messages: [{ role: "user", text: "Hello" }],
  });

const filesOf = (entries: ReadonlyArray<readonly [string, string]>) => new Map(entries);

describe("capMessages", () => {
  const messages = [
    { role: "user" as const, text: "a".repeat(10) },
    { role: "assistant" as const, text: "b".repeat(10) },
    { role: "user" as const, text: "c".repeat(10) },
  ];

  it("keeps every message when they fit", () => {
    expect(capMessages(messages, 30)).toEqual({ messages, truncated: false });
  });

  it("keeps the newest whole messages that fit", () => {
    expect(capMessages(messages, 25)).toEqual({ messages: messages.slice(1), truncated: true });
  });

  it("cuts a newest message longer than the cap, keeping its end", () => {
    const long = [{ role: "assistant" as const, text: "start-" + "x".repeat(20) + "-end" }];
    const capped = capMessages(long, 8);
    expect(capped.truncated).toBe(true);
    expect(capped.messages).toEqual([{ role: "assistant", text: "xxxx-end" }]);
  });
});

describe("conversationMessages", () => {
  it("keeps the user's and the AI's text, without progress notes or tool work", () => {
    const items = [
      { type: "user_message", text: " Fix the login " },
      { type: "assistant_message", phase: "commentary", text: "Looking at files" },
      { type: "reasoning", text: "thinking" },
      { type: "assistant_message", text: "Done." },
      { type: "assistant_message", text: "   " },
    ] as unknown as ReadonlyArray<OrchestrationV2TurnItem>;
    expect(conversationMessages(items)).toEqual([
      { role: "user", text: "Fix the login" },
      { role: "assistant", text: "Done." },
    ]);
  });
});

describe("parseChatCopies", () => {
  it("reads copies in their sender's folder and skips the rest", () => {
    const good = copy({ copyId: "c1" });
    const files = filesOf([
      [chatCopyPath("sara", "env-1", "c1"), encodeChatCopy(good)],
      // Another login's folder: a writer may not speak for someone else.
      [chatCopyPath("omar", "env-2", "c2"), encodeChatCopy(copy({ copyId: "c2" }))],
      // The file name must be the copy's own id.
      [chatCopyPath("sara", "env-1", "other"), encodeChatCopy(copy({ copyId: "c3" }))],
      [chatCopyPath("sara", "env-1", "c4"), "not json"],
      ["writers/sara/env-1.json", "{}"],
    ]);
    expect(parseChatCopies(files, NOW)).toEqual([good]);
  });

  it("skips copies older than 14 days", () => {
    const old = copy({ copyId: "old", sentAt: iso(NOW - 15 * DAY) });
    const files = filesOf([[chatCopyPath("sara", "env-1", "old"), encodeChatCopy(old)]]);
    expect(parseChatCopies(files, NOW)).toEqual([]);
  });
});

describe("copiesTo", () => {
  it("lists only copies to me, newest first", () => {
    const older = copy({ copyId: "a", sentAt: iso(NOW - 2 * DAY) });
    const newer = copy({ copyId: "b", sentAt: iso(NOW - DAY) });
    const other = copy({ copyId: "c", to: "lina" });
    expect(copiesTo([older, other, newer], "omar").map((entry) => entry.copyId)).toEqual([
      "b",
      "a",
    ]);
  });
});

describe("expiredOwnCopyPaths", () => {
  it("names only this server's expired or unreadable copies", () => {
    const fresh = chatCopyPath("sara", "env-1", "fresh");
    const old = chatCopyPath("sara", "env-1", "old");
    const broken = chatCopyPath("sara", "env-1", "broken");
    const otherServer = chatCopyPath("sara", "env-2", "old2");
    const files = filesOf([
      [fresh, encodeChatCopy(copy({ copyId: "fresh" }))],
      [old, encodeChatCopy(copy({ copyId: "old", sentAt: iso(NOW - 20 * DAY) }))],
      [broken, "{"],
      [otherServer, encodeChatCopy(copy({ copyId: "old2", sentAt: iso(NOW - 20 * DAY) }))],
    ]);
    expect(expiredOwnCopyPaths(files, { login: "sara", environmentId: "env-1" }, NOW)).toEqual([
      old,
      broken,
    ]);
  });
});
