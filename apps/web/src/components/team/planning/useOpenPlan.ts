// team-layer: opens the planning page, on the project's unsaved plan when there is one (say from
// before a restart or an update).
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import { useNavigate } from "@tanstack/react-router";

import { teamPlanning } from "~/state/teamPlanning";
import { useAtomCommand } from "~/state/use-atom-command";

export function useOpenPlan() {
  const navigate = useNavigate();
  const latest = useAtomCommand(teamPlanning.latest, { reportFailure: false });
  return async (environmentId: EnvironmentId, projectId: ProjectId) => {
    const result = await latest({ environmentId, input: { projectId } });
    const runId = result._tag === "Success" ? result.value.runId : null;
    await navigate({
      to: "/plan",
      search: { environmentId, projectId, ...(runId ? { runId } : {}) },
    });
  };
}
