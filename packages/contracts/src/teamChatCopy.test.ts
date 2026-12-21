import * as Schema from "effect/Schema";
import { expect, it } from "vite-plus/test";

import { TeamStateChatCopy } from "./teamChatCopy.ts";

const decode = Schema.decodeUnknownOption(TeamStateChatCopy);
const COPY = {
  format: 1,
  copyId: "copy-1",
  from: "sara",
  fromName: "Sara",
  to: "omar",
  title: "Fix login",
  sentAt: "2026-12-21T10:00:00.000Z",
  truncated: false,
  messages: [{ role: "user", text: "Hello" }],
};

it("reads a copy, ignoring fields a newer app may add", () => {
  expect(decode({ ...COPY, later: true })._tag).toBe("Some");
});

it("refuses another format, a login that is not a safe folder name, or a tool message", () => {
  expect(decode({ ...COPY, format: 2 })._tag).toBe("None");
  expect(decode({ ...COPY, from: "../sara" })._tag).toBe("None");
  expect(decode({ ...COPY, messages: [{ role: "tool", text: "ls" }] })._tag).toBe("None");
});
