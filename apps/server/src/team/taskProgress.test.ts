import { assert, describe, it } from "@effect/vitest";

import { movedStatus, taskSignal } from "./taskProgress.ts";

const at = (minute: number) => `2026-12-20T10:${String(minute).padStart(2, "0")}:00.000Z`;
const pullRequest = (state: string, minute: number, isDraft = false) => ({
  state,
  isDraft,
  updatedAt: at(minute),
});

describe("tasks that move by themselves", () => {
  it("reads how far a chat got", () => {
    assert.isNull(taskSignal({ startedAt: null, pullRequest: null }));
    const reached = (request: ReturnType<typeof pullRequest> | null) =>
      taskSignal({ startedAt: at(1), pullRequest: request })?.reached;
    assert.strictEqual(reached(null), "in_progress");
    assert.strictEqual(reached(pullRequest("open", 2, true)), "in_progress");
    assert.strictEqual(reached(pullRequest("closed", 2)), "in_progress");
    assert.strictEqual(reached(pullRequest("open", 2)), "in_review");
    assert.strictEqual(reached(pullRequest("merged", 2)), "done");
  });

  it("moves forward on news and never back", () => {
    const task = { status: "todo", updatedAt: at(5) } as const;
    const open = { reached: "in_review", at: at(4) } as const;
    assert.strictEqual(
      movedStatus(task, { reached: "in_progress", at: at(4) }, null),
      "in_progress",
    );
    assert.strictEqual(movedStatus(task, open, "in_progress"), "in_review");
    assert.isNull(movedStatus({ ...task, status: "done" }, open, "in_progress"));
  });

  it("keeps a card where a person put it until there is something new", () => {
    const movedBack = { status: "in_progress", updatedAt: at(9) } as const;
    const open = { reached: "in_review", at: at(8) } as const;
    assert.isNull(movedStatus(movedBack, open, "in_review"));
    // After a restart nothing was seen yet: the card is newer than the pull request.
    assert.isNull(movedStatus(movedBack, open, undefined));
    assert.strictEqual(movedStatus(movedBack, { reached: "done", at: at(10) }, undefined), "done");
  });
});
