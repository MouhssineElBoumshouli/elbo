import { expect, it } from "vite-plus/test";
import { attentionReason } from "./attention";

const idle = {
  archivedAt: null,
  hasPendingApprovals: false,
  hasPendingUserInput: false,
  hasActionableProposedPlan: false,
  interactionMode: "default" as const,
};
it("lists one actionable reason per chat and removes cleared or archived requests", () => {
  expect(attentionReason(idle)).toBeNull();
  expect(attentionReason({ ...idle, hasPendingUserInput: true })).toBe("Question");
  expect(attentionReason({ ...idle, hasPendingUserInput: true, hasPendingApprovals: true })).toBe(
    "Approval",
  );
  expect(
    attentionReason({ ...idle, hasPendingApprovals: true, archivedAt: "2026-01-01" }),
  ).toBeNull();
  expect(
    attentionReason({ ...idle, interactionMode: "plan", hasActionableProposedPlan: true }),
  ).toBe("Review plan");
  expect(attentionReason({ ...idle, pendingGuestMessageCount: 1 })).toBe("Guest message");
});
