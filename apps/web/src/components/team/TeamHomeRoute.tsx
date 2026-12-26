/**
 * team-layer: picks the project for the Team home / Today page (team/UI_PLAN.md slice 4).
 * Prefers a real workspace project over the built-in "No project" scratch folder when landing on
 * Today without an explicit real project, while still letting the user switch to any project on
 * the page itself.
 */
import { isScratchProject } from "@t3tools/client-runtime/state/projects";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";

import { useProjects } from "~/state/entities";
import { useEnvironment, usePrimaryEnvironmentId } from "~/state/environments";
import { useTeamFeed } from "~/state/teamFeed";

import { SidebarInset } from "../ui/sidebar";
import { TeamHomePage } from "./TeamHomePage";

export function TeamHomeRoute(props: {
  readonly environmentId: EnvironmentId | undefined;
  readonly projectId: ProjectId | undefined;
}) {
  const primaryEnvironmentId = usePrimaryEnvironmentId();
  const environmentId = props.environmentId ?? primaryEnvironmentId;
  const environment = useEnvironment(environmentId);
  const scratchRoot = environment?.serverConfig?.scratchWorkspaceRoot ?? null;
  const projects = useProjects();
  const teams = useTeamFeed(environmentId);
  const here = projects.filter(
    (project) => project.environmentId === environmentId && project.archivedAt === null,
  );
  const realProjects = here.filter((project) => !isScratchProject(project, scratchRoot));
  const inFeed = new Set(teams.flatMap((team) => team.projects.map((p) => p.projectId)));

  const requested =
    props.projectId === undefined
      ? null
      : (here.find((project) => project.id === props.projectId) ?? null);
  const requestedIsScratch = requested !== null && isScratchProject(requested, scratchRoot);
  const preferredReal =
    realProjects.find((project) => inFeed.has(project.id)) ?? realProjects[0] ?? null;

  const selected =
    requested !== null && !requestedIsScratch
      ? requested
      : (preferredReal ?? requested ?? here[0] ?? null);

  if (environmentId === null || selected === null) {
    return (
      <SidebarInset className="h-dvh min-h-0 items-center justify-center">
        <p className="text-sm text-muted-foreground">Add a project to see its day here.</p>
      </SidebarInset>
    );
  }
  // Keyed so switching projects starts with that project's own "since you were last here".
  return (
    <TeamHomePage
      key={`${environmentId}:${selected.id}`}
      environmentId={environmentId}
      projectId={selected.id}
    />
  );
}
