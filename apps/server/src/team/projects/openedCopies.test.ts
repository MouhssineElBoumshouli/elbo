import { ThreadId } from "@t3tools/contracts/baseSchemas";
import { expect, it } from "vite-plus/test";

import {
  decodeOpenedCopies,
  encodeOpenedCopies,
  type OpenedCopy,
  withOpenedCopy,
} from "./openedCopies.ts";

const COPY: OpenedCopy = {
  copyId: "copy-1",
  fromName: "Sara",
  title: "Fix login",
  truncated: true,
  messages: [{ role: "assistant", text: "Done." }],
};

it("reads back what it wrote", () => {
  const copies = withOpenedCopy(new Map(), ThreadId.make("chat-1"), COPY);
  expect(Object.fromEntries(decodeOpenedCopies(encodeOpenedCopies(copies)))).toEqual({
    "chat-1": COPY,
  });
});

it("treats a missing or broken file as no opened copies", () => {
  expect(decodeOpenedCopies(null).size).toBe(0);
  expect(decodeOpenedCopies("{").size).toBe(0);
  expect(decodeOpenedCopies(JSON.stringify({ version: 2, copies: {} })).size).toBe(0);
});
