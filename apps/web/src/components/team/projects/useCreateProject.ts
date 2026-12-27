// team-layer: makes a new, empty project from a name, in the usual projects folder, and waits until
// this window has it. The Welcome page uses it; "New project" in the menu has its own window.
import { scopeProjectRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { ScopedProjectRef } from "@t3tools/contracts/environment";

import { waitForProject } from "~/state/entities";
import { projectEnvironment } from "~/state/projects";
import { useAtomCommand } from "~/state/use-atom-command";

import { toastIfFailed } from "../failureToast";

export function useCreateProject(environmentId: EnvironmentId) {
  const createNew = useAtomCommand(projectEnvironment.createNew, { reportFailure: false });
  return async (
    name: string,
  ): Promise<{ readonly ref: ScopedProjectRef; readonly title: string } | null> => {
    const result = await createNew({ environmentId, input: { name } });
    if (result._tag === "Failure") {
      toastIfFailed("Could not create the project", result);
      return null;
    }
    const ref = scopeProjectRef(environmentId, result.value.projectId);
    await waitForProject(ref).catch(() => null);
    return { ref, title: name };
  };
}
