import { ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { expect, it } from "vite-plus/test";

import {
  decodeCoordinators,
  encodeCoordinators,
  isCoordinator,
  withCoordinator,
} from "./coordinators.ts";

const SHOP = ProjectId.make("shop");
const BLOG = ProjectId.make("blog");

it("keeps one coordinator per project, the newest", () => {
  const first = withCoordinator(new Map(), SHOP, ThreadId.make("chat-1"));
  const both = withCoordinator(first, BLOG, ThreadId.make("chat-2"));
  const replaced = withCoordinator(both, SHOP, ThreadId.make("chat-3"));
  expect(Object.fromEntries(replaced)).toEqual({ shop: "chat-3", blog: "chat-2" });
  expect(isCoordinator(replaced, ThreadId.make("chat-3"))).toBe(true);
  expect(isCoordinator(replaced, ThreadId.make("chat-1"))).toBe(false);
});

it("reads back what it wrote", () => {
  const stored = withCoordinator(new Map(), SHOP, ThreadId.make("chat-1"));
  expect(decodeCoordinators(encodeCoordinators(stored))).toEqual(stored);
});

it("treats a missing or broken file as no coordinators", () => {
  for (const text of [null, "", "not json", '{"version":2,"coordinators":{}}', '{"shop":"x"}']) {
    expect(decodeCoordinators(text).size).toBe(0);
  }
});
