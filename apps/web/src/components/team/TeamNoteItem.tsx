// team-layer: one note on Team home / Today, with its replies and, for a shared plan decision,
// its votes (team/UI_PLAN.md slice 4, PLANNING_FEATURE_PLAN.md slice 6).
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import {
  holderHue,
  holderInitials,
  teamMemberName,
} from "@t3tools/client-runtime/state/teamMarkers";
import { notePathInProject } from "@t3tools/client-runtime/state/teamNotes";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { TeamMemberId } from "@t3tools/contracts/team";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";
import {
  canMarkTeamNoteDone,
  TEAM_NOTE_LIMITS,
  type TeamNote,
  type TeamNoteInput,
} from "@t3tools/contracts/teamNotes";
import { BotIcon, FileIcon } from "lucide-react";
import { useState } from "react";

import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { toastManager } from "~/components/ui/toast";
import { ensureLocalApi } from "~/localApi";
import { teamFeed } from "~/state/teamFeed";
import { useAtomCommand } from "~/state/use-atom-command";
import { teamRelativeTime } from "~/components/team/teamRelativeTime";

import { TeamDecisionCard } from "./TeamDecisionCard";
import { TeamFace } from "./TeamHolderMarks";
import { isTooLong, TooLong } from "./TooLong";

export function useNoteAction(environmentId: EnvironmentId) {
  const note = useAtomCommand(teamFeed.note, { reportFailure: false });
  return (input: TeamNoteInput, failedTitle: string | null) =>
    note({ environmentId, input }).then((result) => {
      if (result._tag !== "Failure") return true;
      if (failedTitle !== null && !isAtomCommandInterrupted(result)) {
        const error = squashAtomCommandFailure(result);
        toastManager.add({
          type: "error",
          title: failedTitle,
          description: error instanceof Error ? error.message : "Try again.",
        });
      }
      return false;
    });
}

const nameOf = (team: TeamFeedTeam, memberId: TeamMemberId) => teamMemberName(team, memberId);

export function NoteItem(props: {
  readonly environmentId: EnvironmentId;
  readonly note: TeamNote;
  readonly team: TeamFeedTeam;
  readonly pathPrefix: string;
  /** From you: say who has seen it. */
  readonly showSeen: boolean;
  readonly act: ReturnType<typeof useNoteAction>;
}) {
  const { note, team, act } = props;
  const me = team.me;
  const [replying, setReplying] = useState(false);
  const [reply, setReply] = useState("");
  const [pending, setPending] = useState(false);
  const path = notePathInProject(note, props.pathPrefix);
  const done = note.doneAt !== null;
  // A vote or a push-back shows in the decision card, not again as a reply.
  const actReplies = new Set(note.acts.map((entry) => entry.replyId));
  const replies = note.replies.filter((answer) => !actReplies.has(answer.replyId));
  const canDone = me !== null && canMarkTeamNoteDone(note, me);
  const mine = note.from === me;
  // The person it is for replies; the author answers a reply.
  const canReply = !done && !team.solo && (note.to === me || note.to === null || mine);
  const from = nameOf(team, note.from);
  const to = note.to === null ? "everyone" : note.to === me ? "you" : nameOf(team, note.to);
  // A teammate's AI asked this for its user; the reply goes back into that chat.
  const answering = note.question !== undefined && note.to === me && !team.solo;

  const run = (input: TeamNoteInput, failedTitle: string) => {
    setPending(true);
    return act(input, failedTitle).then((saved) => {
      setPending(false);
      return saved;
    });
  };
  const canSend =
    !pending && reply.trim().length > 0 && !isTooLong(reply.trim(), TEAM_NOTE_LIMITS.text);
  const remove = async () => {
    const others = team.solo ? "" : " It goes away for everyone in the team.";
    const confirmed = await ensureLocalApi().dialogs.confirm(`Remove this note?${others}`);
    if (!confirmed) return;
    void run(
      { _tag: "remove", teamId: team.teamId, noteId: note.noteId },
      "The note was not removed",
    );
  };
  const sendReply = () => {
    if (!canSend) return;
    const text = reply.trim();
    void run(
      { _tag: "reply", teamId: team.teamId, noteId: note.noteId, text },
      "Your reply was not sent",
    ).then((saved) => {
      if (!saved) return;
      setReply("");
      setReplying(false);
    });
  };

  return (
    <li
      className="flex flex-col gap-1.5 rounded-lg border border-border/70 p-2.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      data-team-note={note.noteId}
      tabIndex={-1}
    >
      <div className="flex flex-wrap items-center gap-1.5 text-muted-foreground">
        {team.solo ? null : (
          <>
            <TeamFace
              initials={holderInitials(
                team.members.find((member) => member.memberId === note.from)?.displayName ??
                  note.from,
              )}
              hue={holderHue(`member:${note.from}`)}
            />
            <span className="font-medium text-foreground">{from}</span>
            <span>to {to}</span>
            <span>·</span>
          </>
        )}
        <span>{teamRelativeTime(note.createdAt)}</span>
        {path === null ? null : (
          <span className="inline-flex items-center gap-1">
            <FileIcon aria-hidden className="size-3" />
            <code className="font-mono text-foreground/90">{path}</code>
          </span>
        )}
        {note.forAgents ? (
          <Badge variant="info">
            <BotIcon aria-hidden />
            Agents know this
          </Badge>
        ) : null}
      </div>
      {note.question === undefined || team.solo ? null : (
        <p className="text-muted-foreground">
          {`${mine ? "Asked from your chat" : `Question from ${from}'s chat`} “${note.question.chatTitle}”`}
        </p>
      )}
      {note.decision === null ? (
        <p className="whitespace-pre-wrap break-words text-foreground">{note.text}</p>
      ) : (
        <TeamDecisionCard environmentId={props.environmentId} team={team} note={note} />
      )}
      {replies.length === 0 ? null : (
        <ul className="flex flex-col gap-1 border-l-2 border-border pl-2">
          {replies.map((answer) => (
            <li key={answer.replyId}>
              <span className="font-medium">{nameOf(team, answer.by)}:</span>{" "}
              <span className="whitespace-pre-wrap break-words">{answer.text}</span>
            </li>
          ))}
        </ul>
      )}
      {props.showSeen && !team.solo ? (
        <p className="text-muted-foreground">
          {note.seenBy.length === 0
            ? "Not seen yet"
            : `Seen by ${note.seenBy.map((memberId) => nameOf(team, memberId)).join(", ")}`}
        </p>
      ) : null}
      {done ? (
        <p className="text-muted-foreground">
          Done{note.doneBy === null || team.solo ? "" : ` by ${nameOf(team, note.doneBy)}`}{" "}
          {teamRelativeTime(note.doneAt!)}
        </p>
      ) : null}
      {replying ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <Input
            size="compact"
            className="min-w-40 flex-1"
            placeholder={answering ? "Your answer" : "Reply"}
            aria-label={answering ? "Your answer" : "Your reply"}
            value={reply}
            disabled={pending}
            autoFocus
            onValueChange={setReply}
            onKeyDown={(event) => {
              if (event.key === "Enter") sendReply();
              if (event.key === "Escape") setReplying(false);
            }}
          />
          <Button size="compact" variant="outline" disabled={!canSend} onClick={sendReply}>
            Send
          </Button>
          <TooLong text={reply} limit={TEAM_NOTE_LIMITS.text} />
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-1">
        {canReply && !replying ? (
          <Button size="compact" variant="ghost-muted" onClick={() => setReplying(true)}>
            {answering ? "Answer" : "Reply"}
          </Button>
        ) : null}
        {canDone ? (
          <Button
            size="compact"
            variant="ghost-muted"
            disabled={pending}
            onClick={() =>
              void run(
                { _tag: "done", teamId: team.teamId, noteId: note.noteId, done: !done },
                "The note was not changed",
              )
            }
          >
            {done ? "Open again" : "Mark done"}
          </Button>
        ) : null}
        {mine ? (
          <Button
            size="compact"
            variant="ghost-destructive"
            disabled={pending}
            onClick={() => void remove()}
          >
            Remove
          </Button>
        ) : null}
      </div>
    </li>
  );
}
