// team-layer: "checked 2 min ago · Refresh" under usage limits, so a person comparing Elbo's
// numbers with the AI's own page knows how old Elbo's are, and can read them again.
import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { teamCheckedAgo } from "@t3tools/shared/teamLimitWords";
import { useState } from "react";

import { useNowMinute } from "../../../hooks/useNowMinute";
import { environmentPresentations } from "../../../state/presentation";
import { serverEnvironment } from "../../../state/server";
import { useAtomCommand } from "../../../state/use-atom-command";
import { Button } from "../../ui/button";

/** The oldest limits check among these, ms; null when none has limits. */
export function oldestLimitsCheck(checks: ReadonlyArray<string | undefined | null>): number | null {
  const times = checks.map((at) => Date.parse(at ?? "")).filter(Number.isFinite);
  return times.length === 0 ? null : Math.min(...times);
}

/** The oldest check across every connected environment's providers (the Usage page). */
export function useOldestLimitsCheck(): number | null {
  const presentations = useAtomValue(environmentPresentations.presentationsWithProvidersAtom);
  return oldestLimitsCheck(
    [...presentations.values()].flatMap(
      (presentation) =>
        presentation.serverConfig?.providers.map((provider) => provider.usageLimits?.checkedAt) ??
        [],
    ),
  );
}

export function TeamLimitsCheckedLabel(props: { readonly checkedAt: number | null }) {
  const nowMinute = useNowMinute();
  if (props.checkedAt === null) return null;
  return (
    <span className="text-xs text-muted-foreground tabular-nums" data-team-limits-checked>
      {teamCheckedAgo(props.checkedAt, Date.parse(`${nowMinute}:00Z`))}
    </span>
  );
}

export function TeamLimitsChecked(props: {
  readonly environmentId: EnvironmentId;
  readonly checkedAt: number | null;
}) {
  const canRefresh = useAtomValue(
    serverEnvironment.refreshProviders.permissionAtom(props.environmentId),
  );
  const refreshProviders = useAtomCommand(serverEnvironment.refreshProviders, {
    label: "Refresh limits",
  });
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await refreshProviders({
      environmentId: props.environmentId,
      input: { limitsOnly: true, fresh: true },
    });
    setRefreshing(false);
  };
  return (
    <span className="flex items-center gap-2">
      <TeamLimitsCheckedLabel checkedAt={props.checkedAt} />
      {canRefresh ? (
        <Button size="xs" variant="ghost" disabled={refreshing} onClick={() => void refresh()}>
          {refreshing ? "Checking…" : "Refresh"}
        </Button>
      ) : null}
    </span>
  );
}
