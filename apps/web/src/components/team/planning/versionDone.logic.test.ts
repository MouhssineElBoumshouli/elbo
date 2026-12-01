import { describe, expect, it } from "vite-plus/test";

import { versionCard } from "./versionDone.logic";

const state = (done: number, total: number, shippedOn: string | null = null) => ({
  ideas: [],
  shippedOn,
  planTasks: { total, done },
});

describe("versionCard", () => {
  it("shows once every plan task is done, until Not yet or Ship it", () => {
    expect(versionCard(null, false)).toBeNull();
    expect(versionCard(state(0, 0), false)).toBeNull();
    expect(versionCard(state(3, 4), false)).toBeNull();
    expect(versionCard(state(4, 4), false)).toBe("done");
    expect(versionCard(state(4, 4), true)).toBeNull();
    expect(versionCard(state(4, 4, "2026-12-20"), false)).toBe("shipped");
  });
});
