// team-layer: a team project's goal, instructions, decisions and coordinator for its page
// (PROJECTS_PLAN.md slices 1 and 2), read from the team's `.team` folder each time the page opens.
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";
import type { TeamProjectOverviewResult } from "@t3tools/contracts/teamProjects";
import { useEffect } from "react";

import { useEnvironmentQuery } from "~/state/query";
import { teamPlanning } from "~/state/teamPlanning";

export type ProjectOverviewState =
  | { readonly kind: "loading" }
  | { readonly kind: "ready"; readonly overview: TeamProjectOverviewResult }
  | { readonly kind: "failed"; readonly error: string };

/** Changes whenever a decision may have been decided, reopened or added. */
const notesKey = (team: Pick<TeamFeedTeam, "notes">) =>
  (team.notes ?? []).map((note) => `${note.noteId}:${note.acts.length}`).join(",");

export function useProjectOverview(
  environmentId: EnvironmentId,
  projectId: ProjectId,
  team: TeamFeedTeam | null,
): ProjectOverviewState | null {
  const teamProject = team !== null && !team.solo;
  const query = useEnvironmentQuery(
    teamProject ? teamPlanning.projectOverview({ environmentId, input: { projectId } }) : null,
  );
  const key = team === null ? "" : notesKey(team);
  const { refresh } = query;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- deciding writes a decision file on disk that the team feed does not carry; a changed note is the only sign to read it again.
  useEffect(() => {
    if (key !== "") refresh();
  }, [key, refresh]);

  if (!teamProject) return null;
  if (query.data !== null) return { kind: "ready", overview: query.data };
  if (query.error !== null) return { kind: "failed", error: query.error };
  return { kind: "loading" };
}
