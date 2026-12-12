import type { ResetCreditChoice } from "@t3tools/shared/usageLimits";

// Separate windows and popovers can spend the same balance before either refreshes.
const pending = new Set<string>();

export function reserveReset(environmentId: string, input: ResetCreditChoice["input"]) {
  const key = JSON.stringify(
    "instanceId" in input
      ? [environmentId, input.instanceId]
      : [environmentId, input.sourceId, input.accountId],
  );
  if (pending.has(key)) return null;
  pending.add(key);
  return () => pending.delete(key);
}
