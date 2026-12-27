// team-layer: what a command waiting for a yes is for, in the AI's own words ("List the project's
// files"). The approval carries only the command; the running step that asks has the words. Pure.
import type { PendingApproval, TimelineEntry } from "../../../session-logic";

export function approvalPurposes(
  approvals: ReadonlyArray<PendingApproval>,
  entries: ReadonlyArray<TimelineEntry>,
): ReadonlyMap<PendingApproval["requestId"], string> {
  const purposes = new Map<PendingApproval["requestId"], string>();
  for (const approval of approvals) {
    const detail = approval.requestKind === "command" ? approval.detail?.trim() : undefined;
    if (!detail) continue;
    const step = entries.findLast((entry) => {
      const item = "projectedItem" in entry ? entry.projectedItem?.item : undefined;
      return item?.type === "command_execution" && item.input.trim() === detail;
    });
    const item = step && "projectedItem" in step ? step.projectedItem?.item : undefined;
    const purpose = item?.type === "command_execution" ? item.description?.trim() : undefined;
    if (purpose) purposes.set(approval.requestId, purpose);
  }
  return purposes;
}
