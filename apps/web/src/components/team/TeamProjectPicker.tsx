// team-layer: Team home's project switcher; a team project is marked "(Team)", scratch chats last.
import { findProjectTeam } from "@t3tools/client-runtime/state/teamMarkers";
import type { ProjectId } from "@t3tools/contracts/baseSchemas";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";
import { FolderGit2Icon } from "lucide-react";

interface PickerProject {
  readonly id: ProjectId;
  readonly title: string;
}

export function TeamProjectPicker(props: {
  readonly projectId: ProjectId;
  readonly projects: ReadonlyArray<PickerProject>;
  readonly scratchProjects: ReadonlyArray<PickerProject>;
  readonly teams: Parameters<typeof findProjectTeam>[0];
  readonly onSwitch: (projectId: ProjectId) => void;
}) {
  const teamOf = (projectId: ProjectId): TeamFeedTeam | undefined =>
    findProjectTeam(props.teams, projectId)?.team;
  return (
    <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <FolderGit2Icon className="size-3.5 shrink-0" aria-hidden />
      <span className="sr-only">Switch project</span>
      <select
        aria-label="Switch project"
        value={props.projectId}
        onChange={(event) => props.onSwitch(event.target.value as ProjectId)}
        className="h-7 max-w-56 cursor-pointer rounded-md border border-border bg-card px-2 text-xs font-medium text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/40"
      >
        {props.projects.map((entry) => {
          const team = teamOf(entry.id);
          return (
            <option key={entry.id} value={entry.id}>
              {team && !team.solo ? `${entry.title} (Team)` : entry.title}
            </option>
          );
        })}
        {props.scratchProjects.map((entry) => (
          <option key={entry.id} value={entry.id}>
            {entry.title} (Scratch)
          </option>
        ))}
      </select>
    </label>
  );
}
