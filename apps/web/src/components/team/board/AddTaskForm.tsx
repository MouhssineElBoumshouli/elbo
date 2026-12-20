// team-layer: adding a task to the board by hand.
import { TEAM_TASK_LIMITS, type TeamFeedTeam, type TeamMemberId } from "@t3tools/contracts";
import { useState } from "react";

import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../../ui/select";
import { Textarea } from "../../ui/textarea";

const NOBODY = "nobody";

export function AddTaskForm(props: {
  readonly team: TeamFeedTeam;
  readonly onAdd: (task: {
    readonly title: string;
    readonly note: string;
    readonly ownerMemberId: TeamMemberId | null;
  }) => Promise<boolean>;
  readonly onClose: () => void;
}) {
  const { team } = props;
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [owner, setOwner] = useState<string>(team.me ?? NOBODY);
  const [saving, setSaving] = useState(false);
  const people = [
    ...team.members.map((member) => ({
      id: member.memberId as string,
      name: member.memberId === team.me ? "You" : member.displayName,
    })),
    { id: NOBODY, name: "Nobody yet" },
  ];

  const add = async () => {
    if (title.trim() === "" || saving) return;
    setSaving(true);
    const added = await props.onAdd({
      title: title.trim(),
      note: note.trim(),
      ownerMemberId: team.members.find((member) => member.memberId === owner)?.memberId ?? null,
    });
    setSaving(false);
    if (!added) return;
    setTitle("");
    setNote("");
  };

  return (
    <form
      className="flex flex-col gap-2 rounded-lg bg-muted/40 p-2.5"
      onSubmit={(event) => {
        event.preventDefault();
        void add();
      }}
    >
      <Input
        autoFocus
        size="compact"
        placeholder="What needs doing?"
        aria-label="Task"
        maxLength={TEAM_TASK_LIMITS.title}
        value={title}
        disabled={saving}
        onValueChange={setTitle}
      />
      <Textarea
        size="sm"
        rows={2}
        placeholder="Details the AI should know (optional)"
        aria-label="Details (optional)"
        maxLength={TEAM_TASK_LIMITS.note}
        value={note}
        disabled={saving}
        onChange={(event) => setNote(event.target.value)}
      />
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
        <Button type="button" size="compact" variant="ghost" onClick={props.onClose}>
          Close
        </Button>
        <Button type="submit" size="compact" disabled={saving || title.trim() === ""}>
          {saving ? "Adding…" : "Add"}
        </Button>
      </div>
    </form>
  );
}
