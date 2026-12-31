// team-layer: whether a project is one the person made, not the hidden folder of "No project" chats.
import { isScratchProject } from "@t3tools/client-runtime/state/projects";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";

import { useProject } from "~/state/entities";
import { useEnvironment } from "~/state/environments";

/** False until the project and its computer are known. */
export function useIsRealProject(
  environmentId: EnvironmentId | undefined,
  projectId: ProjectId | undefined,
): boolean {
  const config = useEnvironment(environmentId ?? null)?.serverConfig;
  const project = useProject(
    environmentId === undefined || projectId === undefined ? null : { environmentId, projectId },
  );
  return (
    project !== null &&
    config != null &&
    !isScratchProject(project, config.scratchWorkspaceRoot ?? null)
  );
}
