// team-layer: the project on screen and its team.
import { findProjectTeam } from "@t3tools/client-runtime/state/teamMarkers";
import { useSearch } from "@tanstack/react-router";
import { useEffect } from "react";

import { useHandleNewThread } from "~/hooks/useHandleNewThread";
import { usePrimaryEnvironmentId } from "~/state/environments";
import { useTeamFeed } from "~/state/teamFeed";

import {
  type PullRequestListPreferences,
  readPullRequestListPreferences,
} from "../pullRequest/pullRequestListPreferences";
import { useHomeProject } from "./useHomeProject";
import { teamHomeTarget } from "./teamHomeTarget";
import { teamPullRequestSearch } from "./teamPullRequests";

function useOpenTeamProject() {
  const { activeThread, activeDraftThread } = useHandleNewThread();
  const target = teamHomeTarget({
    thread: activeThread,
    draft: activeDraftThread,
    page: useSearch({ strict: false }),
  });
  const teams = useTeamFeed(target.environmentId ?? null);
  const projectTeam = findProjectTeam(teams, target.projectId ?? null)?.team;
  return { target, projectTeam, isTeam: projectTeam?.solo === false };
}

type OpenProject = ReturnType<typeof useOpenTeamProject>["target"];

/** The project last on screen. Settings and Usage have none, and must not switch to another. */
let lastProject: OpenProject | null = null;

/** The project the Team / Today entry opens, so its name and dot match the page behind it. */
export function useHomeTeam() {
  const open = useOpenTeamProject().target;
  const target = open.projectId === undefined ? (lastProject ?? open) : open;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- remembers the project on screen for pages that have none
  useEffect(() => {
    if (target.projectId !== undefined) lastProject = target;
  }, [target]);
  const primaryEnvironmentId = usePrimaryEnvironmentId();
  const environmentId = target.environmentId ?? primaryEnvironmentId;
  const project = useHomeProject(environmentId, target.projectId);
  const team = findProjectTeam(useTeamFeed(environmentId), project?.id ?? null)?.team;
  return { target, projectTeam: team, isTeam: team?.solo === false };
}

/** What a "Pull requests" button opens: the team project on screen, else the remembered list. */
export function usePullRequestListSearch(): () => PullRequestListPreferences {
  const { target, isTeam } = useOpenTeamProject();
  const { environmentId, projectId } = target;
  return () =>
    isTeam && environmentId !== undefined && projectId !== undefined
      ? teamPullRequestSearch({ environmentId, projectId })
      : readPullRequestListPreferences();
}
