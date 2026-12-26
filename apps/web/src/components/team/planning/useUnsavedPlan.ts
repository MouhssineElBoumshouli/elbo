// team-layer: whether this project has a plan that is written, or being written, but not saved.
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import { useEffect, useState } from "react";

import { teamPlanning } from "~/state/teamPlanning";
import { useAtomCommand } from "~/state/use-atom-command";

export function useUnsavedPlan(environmentId: EnvironmentId, projectId: ProjectId): boolean {
  const latest = useAtomCommand(teamPlanning.latest, { reportFailure: false });
  const [waits, setWaits] = useState(false);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- asks the server once each time the page opens
  useEffect(() => {
    let live = true;
    void latest({ environmentId, input: { projectId } }).then((result) => {
      if (live) setWaits(result._tag === "Success" && result.value.runId !== null);
    });
    return () => {
      live = false;
    };
  }, [latest, environmentId, projectId]);

  return waits;
}
