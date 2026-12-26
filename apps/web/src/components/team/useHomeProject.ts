// team-layer: the project Team home / Today shows, for the page itself and for the rail that names it.
import { isScratchProject } from "@t3tools/client-runtime/state/projects";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";

import { useProjects } from "~/state/entities";
import { useEnvironment } from "~/state/environments";
import { useTeamFeed } from "~/state/teamFeed";

import { pickHomeProject } from "./teamHomeTarget";

export function useHomeProject(
  environmentId: EnvironmentId | null,
  requestedId: ProjectId | undefined,
) {
  const scratchRoot = useEnvironment(environmentId)?.serverConfig?.scratchWorkspaceRoot ?? null;
  const projects = useProjects();
  const teams = useTeamFeed(environmentId);
  return pickHomeProject({
    requestedId,
    projects: projects.filter(
      (project) => project.environmentId === environmentId && project.archivedAt === null,
    ),
    isScratch: (project) => isScratchProject(project, scratchRoot),
    inTeamFeed: new Set(teams.flatMap((team) => team.projects.map((entry) => entry.projectId))),
  });
}
