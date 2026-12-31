/**
 * team-layer: picks the project for the Team home / Today page (team/UI_PLAN.md slice 4).
 * Prefers a real workspace project over the built-in "No project" scratch folder when landing on
 * Today without an explicit real project, while still letting the user switch to any project on
 * the page itself.
 */
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import { Link } from "@tanstack/react-router";

import { useProject } from "~/state/entities";
import { usePrimaryEnvironmentId } from "~/state/environments";
import { useEnvironmentShellStatus } from "~/state/shell";
import { useTeamFeedLoading } from "~/state/teamFeed";
import { isThreadRouteSnapshotAuthoritative } from "~/threadRoutes";

import { Button } from "../ui/button";
import { SidebarInset } from "../ui/sidebar";
import { Spinner } from "../ui/spinner";
import { TeamHomePage } from "./TeamHomePage";
import { useHomeProject } from "./useHomeProject";

export function TeamHomeRoute(props: {
  readonly environmentId: EnvironmentId | undefined;
  readonly projectId: ProjectId | undefined;
}) {
  const primaryEnvironmentId = usePrimaryEnvironmentId();
  const environmentId = props.environmentId ?? primaryEnvironmentId;
  const selected = useHomeProject(environmentId, props.projectId);

  const projectsLoading = !isThreadRouteSnapshotAuthoritative(
    useEnvironmentShellStatus(environmentId),
  );
  const teamsLoading = useTeamFeedLoading(environmentId);
  const requested = useProject(
    environmentId === null || props.projectId === undefined
      ? null
      : { environmentId, projectId: props.projectId },
  );

  if (environmentId === null || selected === null || teamsLoading) {
    return (
      <SidebarInset className="h-dvh min-h-0">
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center text-sm text-muted-foreground">
          {environmentId === null || projectsLoading || selected !== null ? (
            <Spinner size="lg" aria-label="Loading" />
          ) : props.projectId === undefined ? (
            <p>Add a project to see its day here.</p>
          ) : (
            <>
              <p>
                {requested === null
                  ? "This project is no longer in Elbo."
                  : `"${requested.title}" is archived. Unarchive it in Settings to see its day here.`}
              </p>
              <Button size="sm" variant="outline" render={<Link to="/settings/projects" />}>
                Open Settings
              </Button>
            </>
          )}
        </div>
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
