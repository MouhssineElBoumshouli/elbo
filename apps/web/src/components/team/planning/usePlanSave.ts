// team-layer: "Save the plan" (team/PLANNING_FEATURE_PLAN.md section 7): preview, the AGENTS.md /
// CLAUDE.md choice, then the save. The preview is asked again when the choice changes, so the
// dialog always shows exactly what will be written.
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { TeamPlanSavePreview } from "@t3tools/contracts/teamPlanning";
import { useState } from "react";

import { teamPlanning } from "~/state/teamPlanning";
import { useAtomCommand } from "~/state/use-atom-command";
import { toastManager } from "../../ui/toast";
import { failureText } from "../failureToast";

export function usePlanSave(
  environmentId: EnvironmentId,
  runId: string | undefined,
  /** A team project offers "Share with the team", on by default. */
  inTeam: boolean,
) {
  const previewSave = useAtomCommand(teamPlanning.previewSave, { reportFailure: false });
  const save = useAtomCommand(teamPlanning.save, { reportFailure: false });
  const [preview, setPreview] = useState<TeamPlanSavePreview | null>(null);
  const [tellAgents, setTellAgents] = useState(true);
  // Null follows the project: on in a team once the team has loaded.
  const [shareChoice, setShare] = useState<boolean | null>(null);
  const share = shareChoice ?? inTeam;
  const [busy, setBusy] = useState(false);

  const call = async (
    command: typeof previewSave,
    options: { readonly tell: boolean; readonly share: boolean },
    failure: string,
  ): Promise<boolean> => {
    if (runId === undefined) return false;
    setBusy(true);
    let ok = false;
    try {
      const result = await command({
        environmentId,
        input: { runId, tellAgents: options.tell, share: options.share && inTeam },
      });
      if (result._tag === "Failure") {
        toastManager.add({ type: "error", title: failure, description: failureText(result) });
      } else {
        setPreview(result.value);
        ok = true;
      }
    } catch (error) {
      toastManager.add({
        type: "error",
        title: failure,
        description: error instanceof Error ? error.message : "An error occurred.",
      });
    }
    setBusy(false);
    return ok;
  };

  const options = { tell: tellAgents, share };
  return {
    preview,
    tellAgents,
    share: share && inTeam,
    inTeam,
    busy,
    open: () => call(previewSave, options, "Could not prepare the save"),
    setTellAgents: async (tell: boolean) => {
      if (await call(previewSave, { ...options, tell }, "Could not prepare the save")) {
        setTellAgents(tell);
      }
    },
    setShare: async (next: boolean) => {
      if (await call(previewSave, { ...options, share: next }, "Could not prepare the save")) {
        setShare(next);
      }
    },
    confirm: () => call(save, options, "Could not save the plan"),
    close: () => {
      if (!busy) setPreview(null);
    },
  };
}
