/**
 * team-layer: notes on Team home / Today (team/UI_PLAN.md slice 4). Team: for
 * everyone, for you, from you (with who has seen it); solo: notes to future
 * you. The person a note is for can reply and mark it done; done notes fold
 * away. A note can sit on a file or folder and be marked for agents.
 *
 * Everything comes from the team feed; each action is one `team.note` call,
 * and the feed brings the result back.
 */
import { projectPathToTeamPath, teamNoteLists } from "@t3tools/client-runtime/state/teamNotes";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { teamDecisionsWaiting, teamDecisionsWaitingText } from "@t3tools/contracts/teamDecisions";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";
import { TEAM_NOTE_LIMITS, type TeamNote } from "@t3tools/contracts/teamNotes";
import { useEffect, useRef, useState } from "react";

import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Checkbox } from "~/components/ui/checkbox";
import { Input } from "~/components/ui/input";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { Textarea } from "~/components/ui/textarea";

import { NoteItem, useNoteAction } from "./TeamNoteItem";
import { isTooLong, TooLong } from "./TooLong";
import { useKeptText } from "./useKeptText";

const EVERYONE = "everyone";

/** The three lists (team) or one (solo), the done ones folded, and the form. */
export function TeamNotes(props: {
  readonly environmentId: EnvironmentId;
  readonly team: TeamFeedTeam;
  readonly pathPrefix: string;
  readonly projectFolder: string | null;
}) {
  const { environmentId, team, pathPrefix } = props;
  const act = useNoteAction(environmentId);
  const lists = teamNoteLists(team);
  const waiting =
    team.me === null
      ? null
      : teamDecisionsWaitingText(teamDecisionsWaiting(team.notes ?? [], team.me));
  const [showDone, setShowDone] = useState(false);

  // Notes for this person count as seen once the page shows them; each is sent once.
  const sentSeen = useRef(new Set<string>());
  const teamId = team.teamId;
  const unseenKey = lists.unseen.map((note) => note.noteId).join(",");
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- tells the server which shown notes this person has now seen.
  useEffect(() => {
    const noteIds = unseenKey
      .split(",")
      .filter((noteId) => noteId !== "" && !sentSeen.current.has(noteId));
    if (noteIds.length === 0) return;
    for (const noteId of noteIds) sentSeen.current.add(noteId);
    void act({ _tag: "seen", teamId, noteIds }, null);
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- Keyed by the ids, not the new array each push brings.
  }, [unseenKey, act, teamId]);

  const item = (note: TeamNote, from: boolean) => (
    <NoteItem
      key={note.noteId}
      environmentId={environmentId}
      note={note}
      team={team}
      pathPrefix={pathPrefix}
      showSeen={from}
      act={act}
    />
  );

  return (
    <div className="flex flex-col gap-3" data-team-notes>
      {waiting === null ? null : (
        <p className="text-sm font-medium text-warning-foreground">{waiting}.</p>
      )}
      <p className="text-xs text-muted-foreground">
        {team.solo
          ? "Kept on this computer. If this project becomes a team, your team can read them."
          : "Your team can read these notes."}
      </p>
      <NoteForm team={team} pathPrefix={pathPrefix} projectFolder={props.projectFolder} act={act} />
      {team.solo ? (
        <NoteList title="Notes to future you" count={lists.forYou.length}>
          {lists.forYou.map((note) => item(note, false))}
        </NoteList>
      ) : (
        <>
          <NoteList title="For you" count={lists.forYou.length} badge>
            {lists.forYou.map((note) => item(note, false))}
          </NoteList>
          <NoteList title="For everyone" count={lists.forEveryone.length}>
            {lists.forEveryone.map((note) => item(note, false))}
          </NoteList>
          <NoteList title="From you" count={lists.fromYou.length}>
            {lists.fromYou.map((note) => item(note, true))}
          </NoteList>
        </>
      )}
      {lists.done.length === 0 ? null : (
        <div className="flex flex-col gap-2">
          <Button
            size="compact"
            variant="ghost-muted"
            className="self-start"
            aria-expanded={showDone}
            onClick={() => setShowDone((shown) => !shown)}
          >
            {showDone ? "Hide done" : `Done (${lists.done.length})`}
          </Button>
          {showDone ? (
            <ul className="flex flex-col gap-2 opacity-75">
              {lists.done.map((note) => item(note, note.from === team.me))}
            </ul>
          ) : null}
        </div>
      )}
    </div>
  );
}

function NoteList(props: {
  readonly title: string;
  readonly count: number;
  /** Count open notes in a badge, like the presence chip's questions. */
  readonly badge?: boolean;
  readonly children: React.ReactNode;
}) {
  if (props.count === 0) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        {props.title}
        {props.badge && props.count > 0 ? (
          <Badge variant="warning">
            {props.count} {props.count === 1 ? "note" : "notes"}
          </Badge>
        ) : null}
      </h3>
      <ul className="flex flex-col gap-2">{props.children}</ul>
    </div>
  );
}

function NoteForm(props: {
  readonly team: TeamFeedTeam;
  readonly pathPrefix: string;
  readonly projectFolder: string | null;
  readonly act: ReturnType<typeof useNoteAction>;
}) {
  const { team, act } = props;
  const [text, setText] = useKeptText(`note:${team.teamId}`);
  // Kept with the text: a note for one teammate must not come back addressed to everyone.
  const [keptTo, setTo] = useKeptText(`note:${team.teamId}:to`, EVERYONE);
  const [path, setPath] = useKeptText(`note:${team.teamId}:path`);
  const [forAgents, setForAgents] = useState(false);
  const [pending, setPending] = useState(false);
  const teammates = team.members.filter((member) => member.memberId !== team.me);
  const to = teammates.some((member) => member.memberId === keptTo) ? keptTo : EVERYONE;
  const hasPath = path.trim().length > 0;
  const teamPath = projectPathToTeamPath(path, props.pathPrefix, props.projectFolder);

  const send = () => {
    const trimmed = text.trim();
    if (trimmed.length === 0) return;
    const recipient = teammates.find((member) => member.memberId === to)?.memberId ?? null;
    setPending(true);
    void act(
      {
        _tag: "write",
        teamId: team.teamId,
        text: trimmed,
        to: team.solo ? null : recipient,
        ...(hasPath && teamPath !== null ? { path: teamPath } : {}),
        forAgents: hasPath && forAgents,
      },
      "The note was not saved",
    ).then((saved) => {
      setPending(false);
      if (!saved) return;
      setText("");
      setPath("");
      setForAgents(false);
    });
  };

  return (
    <div className="flex flex-col gap-2 rounded-lg bg-muted/40 p-2.5">
      <Textarea
        size="sm"
        rows={2}
        placeholder={team.solo ? "A note to future you" : "A note to the team or one teammate"}
        aria-label="Note"
        value={text}
        disabled={pending}
        onChange={(event) => setText(event.target.value)}
      />
      <TooLong text={text} limit={TEAM_NOTE_LIMITS.text} />
      <div className="flex flex-wrap items-center gap-2">
        {team.solo ? null : (
          <div className="w-44">
            <Select
              value={to}
              items={Object.fromEntries([
                [EVERYONE, "For everyone"],
                ...teammates.map((member) => [member.memberId, `For ${member.displayName}`]),
              ])}
              onValueChange={(value) => setTo(typeof value === "string" ? value : EVERYONE)}
            >
              <SelectTrigger size="sm" aria-label="Who the note is for">
                <SelectValue />
              </SelectTrigger>
              <SelectPopup>
                <SelectItem value={EVERYONE}>For everyone</SelectItem>
                {teammates.map((member) => (
                  <SelectItem key={member.memberId} value={member.memberId}>
                    For {member.displayName}
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>
          </div>
        )}
        <Input
          size="compact"
          className="min-w-40 flex-1"
          placeholder="About a file or folder? (optional)"
          aria-label="File or folder the note is about (optional)"
          value={path}
          disabled={pending}
          onValueChange={setPath}
        />
      </div>
      {teamPath === null ? (
        <p className="text-xs text-warning-foreground">
          That file is not in this project. Write it from the project&apos;s folder, like
          src/app.js.
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {hasPath ? (
          <label className="flex items-center gap-2 text-xs">
            <Checkbox
              checked={forAgents}
              disabled={pending}
              onCheckedChange={(checked) => setForAgents(checked === true)}
            />
            Tell the AI too, when a chat works on it
          </label>
        ) : null}
        <Button
          size="compact"
          className="ms-auto"
          disabled={
            pending ||
            teamPath === null ||
            text.trim().length === 0 ||
            isTooLong(text, TEAM_NOTE_LIMITS.text)
          }
          onClick={send}
        >
          {pending ? "Saving…" : "Add note"}
        </Button>
      </div>
    </div>
  );
}
