import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";

type AttentionState = Pick<
  EnvironmentThreadShell,
  | "archivedAt"
  | "hasPendingApprovals"
  | "hasPendingUserInput"
  | "pendingSubagentRequest"
  | "pendingGuestMessageCount"
  | "hasActionableProposedPlan"
  | "interactionMode"
>;

export function attentionReason(thread: AttentionState) {
  if (thread.archivedAt != null) return null;
  if (thread.hasPendingApprovals) return "Approval";
  if (thread.hasPendingUserInput) return "Question";
  if (thread.pendingSubagentRequest != null) return "Helper question";
  if ((thread.pendingGuestMessageCount ?? 0) > 0) return "Guest message";
  if (thread.interactionMode === "plan" && thread.hasActionableProposedPlan) return "Review plan";
  return null;
}
