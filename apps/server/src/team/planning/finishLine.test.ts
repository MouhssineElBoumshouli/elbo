import { assert, describe, it } from "@effect/vitest";

import {
  laterIdeas,
  planTaskProgress,
  shippedOn,
  withLaterIdea,
  withShipped,
} from "./finishLine.ts";

describe("later.md", () => {
  it("starts the file, adds ideas once, and reads them back", () => {
    const first = withLaterIdea(null, "  Tag colours\n for pins ", "2026-12-01");
    assert.include(first, "# Later\n");
    assert.include(first, "- 2026-12-01: Tag colours for pins\n");
    const second = withLaterIdea(first, "Dark mode", "2026-12-02");
    assert.strictEqual(withLaterIdea(second, "tag colours for pins", "2026-12-03"), second);
    assert.strictEqual(withLaterIdea(second, "   ", "2026-12-03"), second);
    assert.deepStrictEqual(laterIdeas(second), ["Tag colours for pins", "Dark mode"]);
    // A person's own line without a date still counts.
    assert.deepStrictEqual(laterIdeas(`${second}- Export to PDF\n`).at(-1), "Export to PDF");
    assert.deepStrictEqual(laterIdeas(null), []);
  });
});

describe("Shipped line in plan.md", () => {
  it("is set after the title, found again, and taken back", () => {
    const plan = "# Pinboard\n\nWeek 1: saving.\n";
    const shipped = withShipped(plan, "2026-12-20");
    assert.strictEqual(shipped, "# Pinboard\n\nShipped: 2026-12-20\n\nWeek 1: saving.\n");
    assert.strictEqual(shippedOn(shipped), "2026-12-20");
    assert.strictEqual(withShipped(shipped, "2026-12-21"), withShipped(plan, "2026-12-21"));
    assert.strictEqual(withShipped(shipped, null), plan);
    assert.isNull(shippedOn(plan));
  });
});

describe("plan task progress", () => {
  it("counts only the plan's tasks", () => {
    const task = (note: string | null, status: string) => ({ note, status });
    assert.deepStrictEqual(
      planTaskProgress(
        [
          task("From the plan · Week 1 · 4 h", "done"),
          task("From the plan · Week 2 · 2 h", "in_progress"),
          task("Found while testing", "todo"),
          task(null, "todo"),
        ],
        "From the plan",
      ),
      { total: 2, done: 1 },
    );
  });
});
