// team-layer: Elbo's own install of an AI (Antigravity) in Check my setup: a progress line while it
// downloads, then the row is checked again by itself, with no restart.
import type { EnvironmentId, ProviderInstanceId } from "@t3tools/contracts";
import { useEffect, useEffectEvent } from "react";

import { useEnvironmentQuery } from "../../../state/query";
import { serverEnvironment } from "../../../state/server";

export function TeamSetupManagedInstall(props: {
  readonly environmentId: EnvironmentId;
  readonly instanceId: ProviderInstanceId;
  readonly name: string;
  readonly onFinished: (succeeded: boolean) => void;
}) {
  const state = useEnvironmentQuery(
    serverEnvironment.providerInstallState({
      environmentId: props.environmentId,
      input: { instanceId: props.instanceId },
    }),
  ).data;
  const phase = state?.phase ?? "downloading";
  const ended = phase === "succeeded" || phase === "failed" || phase === "cancelled";
  const finished = useEffectEvent(props.onFinished);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- the install runs on the server; its end is the only sign to check the row again
  useEffect(() => {
    if (ended) finished(phase === "succeeded");
  }, [ended, phase]);
  const megabytes = (bytes: number) => (bytes / 1_000_000).toFixed(1);
  const progress =
    state == null || state.downloadedBytes === 0
      ? ""
      : state.totalBytes != null && state.totalBytes > 0
        ? ` (${megabytes(state.downloadedBytes)} of ${megabytes(state.totalBytes)} MB)`
        : ` (${megabytes(state.downloadedBytes)} MB so far)`;
  return (
    <p role="status" className="px-4 pb-3 text-xs text-muted-foreground">
      {phase === "failed"
        ? `${props.name} could not be installed. Check your internet connection, then try again.`
        : phase === "succeeded"
          ? `${props.name} is installed. Checking it…`
          : `Installing ${props.name}${progress}… this can take a few minutes.`}
    </p>
  );
}
