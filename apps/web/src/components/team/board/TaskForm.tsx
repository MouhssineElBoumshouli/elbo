// team-layer: writing a task by hand, a new one or one already on the board.
import type { TeamId, TeamMemberId, TeamTask, TeamTaskId } from "@t3tools/contracts/team";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";
import { TEAM_TASK_LIMITS } from "@t3tools/contracts/teamTasks";
import { useState } from "react";

import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../../ui/select";
import { Textarea } from "../../ui/textarea";
import { isTooLong, TooLong } from "../TooLong";
import { readKeptText, useKeptText } from "../useKeptText";

const NOBODY = "nobody";
const taskDraftKey = (teamId: TeamId, taskId?: TeamTaskId) =>
  taskId === undefined ? `task:${teamId}` : `task:${teamId}:${taskId}`;

/** A change someone started for this task, or a new one's text, and has not saved. */
export const hasTaskDraft = (teamId: TeamId, taskId?: TeamTaskId) => {
  const key = taskDraftKey(teamId, taskId);
  const kept = [key, `${key}:note`, ...(taskId === undefined ? [] : [`${key}:owner`])];
  return kept.some((part) => readKeptText(part) !== "");
};

export function TaskForm(props: {
  readonly team: TeamFeedTeam;
  /** The task to change; without it the form writes new ones, one after another. */
  readonly task?: Pick<TeamTask, "taskId" | "title" | "note" | "ownerMemberId">;
  readonly onSave: (task: {
    readonly title: string;
    readonly note: string;
    readonly ownerMemberId: TeamMemberId | null;
  }) => Promise<boolean>;
  readonly onClose: () => void;
}) {
  const { team, task } = props;
  const keep = taskDraftKey(team.teamId, task?.taskId);
  const [title, setTitle] = useKeptText(keep, task?.title);
  const [note, setNote] = useKeptText(`${keep}:note`, task?.note ?? "");
  const [keptOwner, setOwner] = useKeptText(
    `${keep}:owner`,
    (task === undefined ? team.me : task.ownerMemberId) ?? NOBODY,
  );
  const owner = team.members.some((member) => member.memberId === keptOwner) ? keptOwner : NOBODY;
  const [saving, setSaving] = useState(false);
  const people = [
    ...team.members.map((member) => ({
      id: member.memberId as string,
      name: member.memberId === team.me ? "You" : member.displayName,
    })),
    { id: NOBODY, name: "Nobody yet" },
  ];

  const complete =
    title.trim() !== "" &&
    !isTooLong(title, TEAM_TASK_LIMITS.title) &&
    !isTooLong(note, TEAM_TASK_LIMITS.note);

  const save = async () => {
    if (!complete || saving) return;
    setSaving(true);
    const saved = await props.onSave({
      title: title.trim(),
      note: note.trim(),
      ownerMemberId: team.members.find((member) => member.memberId === owner)?.memberId ?? null,
    });
    setSaving(false);
    if (!saved) return;
    if (task !== undefined) return cancelEdit();
    setTitle("");
    setNote("");
  };
  const cancelEdit = () => {
    for (const forget of [setTitle, setNote, setOwner]) forget("");
    props.onClose();
  };

  return (
    <form
      className="flex flex-col gap-2 rounded-lg bg-muted/40 p-2.5"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <Input
        autoFocus
        size="compact"
        placeholder="What needs doing?"
        aria-label="Task"
        value={title}
        disabled={saving}
        onValueChange={setTitle}
      />
      <TooLong text={title} limit={TEAM_TASK_LIMITS.title} />
      <Textarea
        size="sm"
        rows={2}
        placeholder="Details the AI should know (optional)"
        aria-label="Details (optional)"
        value={note}
        disabled={saving}
        onChange={(event) => setNote(event.target.value)}
      />
      <TooLong text={note} limit={TEAM_TASK_LIMITS.note} />
      <div className="flex flex-wrap items-center gap-2">
        {team.solo ? null : (
          <div className="w-40">
            <Select
              value={owner}
              items={Object.fromEntries(people.map((person) => [person.id, person.name]))}
              onValueChange={(value) => setOwner(typeof value === "string" ? value : NOBODY)}
            >
              <SelectTrigger size="sm" aria-label="Who does it">
                <SelectValue />
              </SelectTrigger>
              <SelectPopup>
                {people.map((person) => (
                  <SelectItem key={person.id} value={person.id}>
                    {person.name}
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>
          </div>
        )}
        <span className="grow" />
        <Button
          type="button"
          size="compact"
          variant="ghost"
          onClick={task === undefined ? props.onClose : cancelEdit}
        >
          {task === undefined ? "Close" : "Cancel"}
        </Button>
        <Button type="submit" size="compact" disabled={saving || !complete}>
          {task === undefined ? (saving ? "Adding…" : "Add") : saving ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}
