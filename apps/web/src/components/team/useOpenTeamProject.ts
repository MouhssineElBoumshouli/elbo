// team-layer: the project on screen and its team.
import { findProjectTeam } from "@t3tools/client-runtime/state/teamMarkers";
import { useSearch } from "@tanstack/react-router";

import { useHandleNewThread } from "~/hooks/useHandleNewThread";
import { useTeamFeed } from "~/state/teamFeed";

import {
  type PullRequestListPreferences,
  readPullRequestListPreferences,
} from "../pullRequest/pullRequestListPreferences";
import { teamHomeTarget } from "./teamHomeTarget";
import { teamPullRequestSearch } from "./teamPullRequests";

export function useOpenTeamProject() {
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

/** What a "Pull requests" button opens: the team project on screen, else the remembered list. */
export function usePullRequestListSearch(): () => PullRequestListPreferences {
  const { target, isTeam } = useOpenTeamProject();
  const { environmentId, projectId } = target;
  return () =>
    isTeam && environmentId !== undefined && projectId !== undefined
      ? teamPullRequestSearch({ environmentId, projectId })
      : readPullRequestListPreferences();
}
