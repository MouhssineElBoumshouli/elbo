import "~/index.css";
import type { TeamReviewResult } from "@t3tools/contracts/teamReview";
import { expect, it } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { render } from "../../../test/render";
import { TeamReviewCard } from "./TeamReviewCard";

const result: TeamReviewResult = {
  reviewId: "one",
  mineCommit: "a",
  otherCommit: "b",
  status: "complete",
  summary: "All clear",
  cached: false,
  coverage: {
    reviewedFiles: 2,
    totalFiles: 2,
    lensesRun: ["integration"],
    notes: [],
    truncated: false,
  },
  mergeOrderHint: "Merge topic first.",
  findings: Array.from({ length: 4 }, (_, i) => ({
    id: String(i),
    severity: i ? "medium" : "high",
    lens: "integration",
    path: "main.ts",
    startLine: i + 1,
    endLine: i + 1,
    title: "Issue " + i,
    trigger: "Shared lines.",
    impact: "Changes collide.",
    suggestion: "Reconcile both.",
    verified: true,
    evidence: "sample " + i,
  })),
};
it("expands the fourth finding and reveals evidence", async () => {
  await using screen = await render(<TeamReviewCard result={result} />);
  await expect.element(screen.getByText("Review · 1 high · 3 medium")).toBeVisible();
  await expect.element(screen.getByText("Merge topic first.")).toBeVisible();
  await expect.element(screen.getByText("Issue 3")).not.toBeInTheDocument();
  await userEvent.click(screen.getByText("Show 1 more"));
  await expect.element(screen.getByText("main.ts:4")).toBeVisible();
  await userEvent.click(screen.getByText("Evidence").first());
  await expect.element(screen.getByText("sample 0")).toBeVisible();
  await userEvent.click(screen.getByText("Show fewer"));
  await expect.element(screen.getByText("Issue 3")).not.toBeInTheDocument();
});
it("reports a complete empty review", async () => {
  await using screen = await render(<TeamReviewCard result={{ ...result, findings: [] }} />);
  await expect.element(screen.getByText("Review · All clear")).toBeVisible();
});
