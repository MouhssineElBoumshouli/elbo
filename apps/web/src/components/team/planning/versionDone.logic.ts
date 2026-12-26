// team-layer: when Team home shows "Version 1 is done" (Part D).
import type { TeamFinishLineState } from "@t3tools/contracts/teamPlanning";

/** "done" once every task of the saved plan is done; "shipped" after Ship it, with a way back. */
export function versionCard(
  state: TeamFinishLineState | null,
  notYet: boolean,
): "done" | "shipped" | null {
  if (state === null) return null;
  if (state.shippedOn !== null) return "shipped";
  const { total, done } = state.planTasks;
  return total > 0 && done === total && !notYet ? "done" : null;
}
