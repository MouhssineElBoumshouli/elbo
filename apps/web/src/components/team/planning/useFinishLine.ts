// team-layer: the project's finish line (Part D): ideas saved for later, the plan's task progress
// and whether the version shipped, read from its server and updated by each change.
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import type { TeamFinishLineState } from "@t3tools/contracts/teamPlanning";
import { useEffect, useState } from "react";

import { teamPlanning } from "~/state/teamPlanning";
import { useAtomCommand } from "~/state/use-atom-command";
import { toastManager } from "../../ui/toast";
import { failureText } from "../failureToast";

export function useFinishLine(environmentId: EnvironmentId, projectId: ProjectId) {
  const load = useAtomCommand(teamPlanning.finishLine, { reportFailure: false });
  const saveForLater = useAtomCommand(teamPlanning.saveForLater, { reportFailure: false });
  const setShipped = useAtomCommand(teamPlanning.setShipped, { reportFailure: false });
  const [state, setState] = useState<TeamFinishLineState | null>(null);
  const [busy, setBusy] = useState(false);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- reads later.md, plan.md and the plan's tasks from the project's server
  useEffect(() => {
    let live = true;
    void load({ environmentId, input: { projectId } }).then((result) => {
      if (live && result._tag === "Success") setState(result.value);
    });
    return () => {
      live = false;
    };
  }, [load, environmentId, projectId]);

  const change = async (run: () => ReturnType<typeof load>, failure: string): Promise<boolean> => {
    setBusy(true);
    const result = await run();
    setBusy(false);
    if (result._tag === "Failure") {
      toastManager.add({ type: "error", title: failure, description: failureText(result) });
      return false;
    }
    setState(result.value);
    return true;
  };

  return {
    state,
    busy,
    saveForLater: (idea: string) =>
      change(
        () => saveForLater({ environmentId, input: { projectId, idea: idea.trim() } }),
        "Could not save it",
      ),
    setShipped: (shipped: boolean) =>
      change(
        () => setShipped({ environmentId, input: { projectId, shipped } }),
        "Could not update the plan",
      ),
  };
}
