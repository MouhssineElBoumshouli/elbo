import { describe, expect, it } from "vite-plus/test";

import { firstAnswerReport } from "./team-first-answer.ts";

describe("firstAnswerReport", () => {
  it("leaves uncounted steps out of the total and ranks the costliest counted ones", () => {
    const report = firstAnswerReport(
      [
        { name: "Download", ms: 90_000, counted: false },
        { name: "Install", ms: 20_000, counted: true },
        { name: "Set up Claude", ms: 60_000, counted: true },
        { name: "Pick a folder", ms: 2_000, counted: true },
        { name: "First answer", ms: 8_000, counted: true },
      ],
      120_000,
    );
    expect(report.totalMs).toBe(90_000);
    expect(report.withinBudget).toBe(true);
    expect(report.costliest.map((step) => step.name)).toEqual([
      "Set up Claude",
      "Install",
      "First answer",
    ]);
  });
});
