// team-layer: the project on screen and its team.
import { findProjectTeam } from "@t3tools/client-runtime/state/teamMarkers";
import { useSearch } from "@tanstack/react-router";
import { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import * as Schema from "effect/Schema";
import { useEffect } from "react";

import { useHandleNewThread } from "~/hooks/useHandleNewThread";
import { usePrimaryEnvironmentId } from "~/state/environments";
import { useTeamFeed } from "~/state/teamFeed";

import {
  type PullRequestListPreferences,
  readPullRequestListPreferences,
} from "../pullRequest/pullRequestListPreferences";
import { useHomeProject } from "./useHomeProject";
import { useIsRealProject } from "./useIsRealProject";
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

const LAST_PROJECT = "elbo:last-project";
const isProjectRef = Schema.is(
  Schema.Struct({ environmentId: EnvironmentId, projectId: ProjectId }),
);

/** The project last on screen. Settings, Usage and "No project" chats must not switch to another. */
let lastProject: OpenProject | null = readLastProject();

function readLastProject(): OpenProject | null {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(LAST_PROJECT) ?? "null");
    return isProjectRef(saved) ? saved : null;
  } catch {
    return null;
  }
}

function rememberProject(project: OpenProject) {
  lastProject = project;
  try {
    sessionStorage.setItem(LAST_PROJECT, JSON.stringify(project));
  } catch {}
}

/** The project the Team / Today entry opens, so its name and dot match the page behind it. */
export function useHomeTeam() {
  const open = useOpenTeamProject().target;
  const isReal = useIsRealProject(open.environmentId, open.projectId);
  const target = isReal ? open : (lastProject ?? open);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- remembers the project on screen for pages that have none
  useEffect(() => {
    if (isReal) rememberProject(target);
  }, [isReal, target]);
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
