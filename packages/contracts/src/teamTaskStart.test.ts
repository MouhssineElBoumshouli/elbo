import { assert, describe, it } from "@effect/vitest";

import {
  isFirstVersionTask,
  taskDetail,
  taskDetailLine,
  taskNoteWith,
  taskStartMessage,
} from "./teamTaskStart.ts";

const task = (title: string, note: string | null, paths: ReadonlyArray<string> = []) => ({
  title,
  note,
  paths,
});

describe("a task's first chat message", () => {
  it("shows a plan task's note without the mark, and a hand-made note as written", () => {
    assert.strictEqual(taskDetail(task("Login", "From the plan · Week 1 · 6 h")), "Week 1 · 6 h");
    assert.strictEqual(taskDetail(task("Logo", "  By hand  ")), "By hand");
    assert.strictEqual(taskDetail(task("Logo", "From the plan")), null);
    assert.strictEqual(taskDetail(task("Logo", null)), null);
  });

  it("does not say First version twice when the title says it", () => {
    const note = "From the plan · First version · Step 1 · 2 h";
    assert.strictEqual(taskDetailLine(task("First version: a list", note)), "Step 1 · 2 h");
    assert.strictEqual(taskDetailLine(task("A list", note)), "First version · Step 1 · 2 h");
    assert.strictEqual(
      taskDetailLine(task("First version", "From the plan · First version")),
      null,
    );
  });

  it("keeps a plan task's mark when a person changes its details", () => {
    assert.strictEqual(
      taskNoteWith(task("A", "From the plan · old"), "new"),
      "From the plan · new",
    );
    assert.strictEqual(taskNoteWith(task("A", "From the plan · old"), ""), "From the plan");
    assert.strictEqual(taskNoteWith(task("A", "old"), "new"), "new");
    assert.strictEqual(taskNoteWith(task("A", null), ""), "");
  });

  it("knows the plan's first version only by the plan's mark", () => {
    assert.isTrue(isFirstVersionTask(task("A", "From the plan · First version · Week 1")));
    assert.isFalse(isFirstVersionTask(task("A", "First version · Week 1")));
    assert.isFalse(isFirstVersionTask(task("A", "From the plan · Week 2")));
  });

  it("starts a chat with the task, its folders and how to hand it over", () => {
    const planned = task("Login", "From the plan · Week 1", ["app/users"]);
    const message = taskStartMessage(planned, false);
    assert.isTrue(message.startsWith("Our task: Login\nDetails: Week 1\nStay in: app/users\n"));
    assert.include(message, "ready to share with the team");
    assert.include(message, "run the whole project");
    assert.notInclude(taskStartMessage(planned, true), "share");
  });

  it("asks for only the smallest running version on the plan's first task", () => {
    const first = task("A list you can add to", "From the plan · First version · Week 1");
    assert.isTrue(
      taskStartMessage(first, false).startsWith(
        "Let's build the first version: A list you can add to\nDetails: First version · Week 1\n",
      ),
    );
    assert.include(taskStartMessage(first, true), "wait for me to say it works");
  });
});
