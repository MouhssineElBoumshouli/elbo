// team-layer: a team project's goal, instructions and decisions for its page (PROJECTS_PLAN.md
// slice 1), read from the team's `.team` folder each time the page opens.
import type { EnvironmentId, TeamFeedTeam, TeamProjectOverviewResult } from "@t3tools/contracts";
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
  team: TeamFeedTeam | null,
): ProjectOverviewState | null {
  const teamId = team === null || team.solo ? null : team.teamId;
  const query = useEnvironmentQuery(
    teamId === null ? null : teamPlanning.projectOverview({ environmentId, input: { teamId } }),
  );
  const key = team === null ? "" : notesKey(team);
  const { refresh } = query;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- deciding writes a decision file on disk that the team feed does not carry; a changed note is the only sign to read it again.
  useEffect(() => {
    if (key !== "") refresh();
  }, [key, refresh]);

  if (teamId === null) return null;
  if (query.data !== null) return { kind: "ready", overview: query.data };
  if (query.error !== null) return { kind: "failed", error: query.error };
  return { kind: "loading" };
}
