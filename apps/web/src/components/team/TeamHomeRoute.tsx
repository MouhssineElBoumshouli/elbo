/**
 * team-layer: picks the project for the Team home / Today page (team/UI_PLAN.md slice 4).
 * Prefers a real workspace project over the built-in "No project" scratch folder when landing on
 * Today without an explicit real project, while still letting the user switch to any project on
 * the page itself.
 */
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";

import { usePrimaryEnvironmentId } from "~/state/environments";

import { SidebarInset } from "../ui/sidebar";
import { TeamHomePage } from "./TeamHomePage";
import { useHomeProject } from "./useHomeProject";

export function TeamHomeRoute(props: {
  readonly environmentId: EnvironmentId | undefined;
  readonly projectId: ProjectId | undefined;
}) {
  const primaryEnvironmentId = usePrimaryEnvironmentId();
  const environmentId = props.environmentId ?? primaryEnvironmentId;
  const selected = useHomeProject(environmentId, props.projectId);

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
