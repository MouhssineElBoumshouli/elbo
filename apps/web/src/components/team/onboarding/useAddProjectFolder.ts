// team-layer: adds a folder on the server as a project and waits until the client has it. Used by
// the welcome screen's folder picker and by Join a team after the download.
import { scopeProjectRef } from "@t3tools/client-runtime/environment";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import { inferProjectTitleFromPath } from "@t3tools/client-runtime/state/projects";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { ScopedProjectRef } from "@t3tools/contracts/environment";

import { newProjectId } from "~/lib/utils";
import { waitForProject } from "~/state/entities";
import { projectEnvironment } from "~/state/projects";
import { useAtomCommand } from "~/state/use-atom-command";
import { toastManager } from "../../ui/toast";

export function useAddProjectFolder(environmentId: EnvironmentId) {
  const createProject = useAtomCommand(projectEnvironment.create, { reportFailure: false });
  return async (
    path: string,
    title = inferProjectTitleFromPath(path),
  ): Promise<{ readonly ref: ScopedProjectRef; readonly title: string } | null> => {
    const projectId = newProjectId();
    const result = await createProject({
      environmentId,
      input: {
        projectId,
        title,
        workspaceRoot: path,
        createWorkspaceRootIfMissing: true,
        defaultModelSelection: null,
      },
    });
    if (result._tag === "Failure") {
      if (!isAtomCommandInterrupted(result)) {
        const error = squashAtomCommandFailure(result);
        toastManager.add({
          type: "error",
          title: "Could not add the folder",
          description: error instanceof Error ? error.message : "Try another folder.",
        });
      }
      return null;
    }
    const ref = scopeProjectRef(environmentId, projectId);
    await waitForProject(ref, 3_000).catch(() => null);
    return { ref, title };
  };
}
