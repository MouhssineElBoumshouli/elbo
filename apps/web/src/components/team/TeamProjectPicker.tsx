// team-layer: Team home's project switcher; a team project is marked "(Team)", scratch chats last.
import { findProjectTeam } from "@t3tools/client-runtime/state/teamMarkers";
import type { ProjectId } from "@t3tools/contracts/baseSchemas";

import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../ui/select";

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
  const nameOf = (entry: PickerProject) => {
    const team = findProjectTeam(props.teams, entry.id)?.team;
    return team && !team.solo ? `${entry.title} (Team)` : entry.title;
  };
  const choices = [
    ...props.projects.map((entry) => ({ id: entry.id, name: nameOf(entry) })),
    ...props.scratchProjects.map((entry) => ({ id: entry.id, name: `${entry.title} (Scratch)` })),
  ];
  return (
    <div className="w-52">
      <Select
        value={props.projectId}
        items={Object.fromEntries(choices.map((choice) => [choice.id, choice.name]))}
        onValueChange={(value) => {
          if (value !== null && value !== props.projectId) props.onSwitch(value);
        }}
      >
        <SelectTrigger size="sm" aria-label="Switch project">
          <SelectValue />
        </SelectTrigger>
        <SelectPopup alignItemWithTrigger={false}>
          {choices.map((choice) => (
            <SelectItem key={choice.id} value={choice.id}>
              {choice.name}
            </SelectItem>
          ))}
        </SelectPopup>
      </Select>
    </div>
  );
}
