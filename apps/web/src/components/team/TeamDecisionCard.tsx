// team-layer: a shared plan decision on its Note (team/PLANNING_FEATURE_PLAN.md slice 6): the
// votes, the team's push-backs, and what this member can do: vote, push back on their own AI, and,
// as the decider, decide, reopen or hand the role over. The rules live in contracts teamDecisions.
import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import { teamMemberName } from "@t3tools/client-runtime/state/teamMarkers";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import {
  pushBackOutcome,
  teamDecisionActProblem,
  teamDecisionState,
} from "@t3tools/contracts/teamDecisions";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";
import type { TeamNote, TeamNoteAct } from "@t3tools/contracts/teamNotes";
import { useState } from "react";

import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Spinner } from "~/components/ui/spinner";
import { toastManager } from "~/components/ui/toast";
import { teamPlanning } from "~/state/teamPlanning";
import { useAtomCommand } from "~/state/use-atom-command";

const VOTE_WORDS = { agree: "agrees", prefer: "prefers", against: "is against" } as const;
const MY_VOTE_WORDS = { agree: "agree", prefer: "prefer", against: "are against" } as const;

// Options are whole sentences; a button keeps one line, the card above shows the full text.
const shortLabel = (text: string, max = 48) =>
  text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;

export function TeamDecisionCard(props: {
  readonly environmentId: EnvironmentId;
  readonly team: TeamFeedTeam;
  readonly note: TeamNote;
}) {
  const { note, team } = props;
  const actCommand = useAtomCommand(teamPlanning.act, { reportFailure: false });
  const pushBackCommand = useAtomCommand(teamPlanning.pushBackShared, { reportFailure: false });
  const [pending, setPending] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [handTo, setHandTo] = useState("");
  const state = teamDecisionState(note);
  const decision = note.decision;
  const me = team.me;
  if (state === null || decision === null || me === null) return null;
  const name = (memberId: string) => teamMemberName(team, memberId as never);
  const mine = state.votes.find((vote) => vote.by === me);
  const deciding = state.decider === me;
  const others = decision.options.filter((option) => option !== state.pick);

  const failed = (title: string, result: { readonly _tag: "Failure" } & object) => {
    const error = squashAtomCommandFailure(result as never);
    toastManager.add({
      type: "error",
      title,
      description: error instanceof Error ? error.message : "Try again.",
    });
  };

  const act = async (next: Exclude<TeamNoteAct, { readonly _tag: "pushBack" }>, label: string) => {
    const problem = teamDecisionActProblem(note, me, next);
    if (problem !== null) {
      toastManager.add({ type: "error", title: "Not now", description: problem });
      return;
    }
    setPending(label);
    const result = await actCommand({
      environmentId: props.environmentId,
      input: { teamId: team.teamId, noteId: note.noteId, act: next },
    });
    setPending(null);
    if (result._tag === "Failure") failed("That did not go through", result);
    else setReason("");
  };

  const pushBack = async () => {
    if (!message.trim()) return;
    setPending("push-back");
    const result = await pushBackCommand({
      environmentId: props.environmentId,
      input: { teamId: team.teamId, noteId: note.noteId, message: message.trim() },
    });
    setPending(null);
    if (result._tag === "Failure") failed("The push-back got no answer", result);
    else setMessage("");
  };

  const vote = (choice: "agree" | "prefer" | "against", option = "") =>
    void act({ _tag: "vote", choice, option, reason: reason.trim() }, `vote:${choice}:${option}`);
  const chosen = (choice: string, option = "") =>
    mine?.choice === choice && (choice !== "prefer" || mine.option === option);
  const busy = pending !== null;

  return (
    <div className="flex flex-col gap-2 rounded-md bg-muted/40 p-2" data-team-decision>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-medium text-foreground">
          {decision.number} · {decision.title}: {state.pick}
        </span>
        <Badge variant={state.status === "active" ? "success" : "warning"}>
          {state.status === "active"
            ? `Decided by ${state.decidedBy === me ? "you" : name(state.decidedBy ?? state.decider)}`
            : "Proposed"}
        </Badge>
        {state.status === "proposed" ? (
          <span className="text-muted-foreground">
            {deciding ? "You decide" : `${name(state.decider)} decides`}
          </span>
        ) : null}
      </div>
      <p className="text-muted-foreground">{decision.why}</p>
      {others.length > 0 ? (
        <p className="text-muted-foreground">Also looked at: {others.join(", ")}</p>
      ) : null}
      {state.votes.length > 0 ? (
        <ul className="flex flex-col gap-0.5">
          {state.votes.map((entry) => (
            <li key={entry.by}>
              <span className="font-medium">{name(entry.by)}</span>{" "}
              {(entry.by === me ? MY_VOTE_WORDS : VOTE_WORDS)[entry.choice]}
              {entry.choice === "prefer" ? ` ${entry.option}` : ""}
              {entry.reason ? `: ${entry.reason}` : ""}
            </li>
          ))}
        </ul>
      ) : null}
      {state.pushBacks.map((entry) => (
        <div key={`${entry.by}:${entry.message}`} className="border-l-2 border-border ps-2">
          <span className="font-medium">{name(entry.by)} pushed back:</span> {entry.message}{" "}
          <span className="text-muted-foreground">
            The plan's writer {pushBackOutcome(entry)}: {entry.answer}
          </span>
          {deciding && state.status === "proposed" && entry.verdict === "change" ? (
            <Button
              size="xs"
              variant="outline"
              disabled={busy}
              onClick={() =>
                void act({ _tag: "decide", pick: entry.pick, rule: entry.rule }, "take-change")
              }
            >
              Take {shortLabel(entry.pick)}
            </Button>
          ) : null}
        </div>
      ))}

      {pending === "push-back" ? (
        <p role="status" className="flex items-center gap-2 text-muted-foreground">
          <Spinner className="size-3" />
          Your AI is answering your push-back…
        </p>
      ) : null}

      {state.status === "proposed" ? (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              size="xs"
              variant={chosen("agree") ? "default" : "outline"}
              disabled={busy}
              onClick={() => vote("agree")}
            >
              Agree
            </Button>
            {others.map((option) => (
              <Button
                key={option}
                size="xs"
                variant={chosen("prefer", option) ? "default" : "outline"}
                disabled={busy}
                onClick={() => vote("prefer", option)}
                title={option}
              >
                Prefer {shortLabel(option)}
              </Button>
            ))}
            <Button
              size="xs"
              variant={chosen("against") ? "default" : "outline"}
              disabled={busy || !reason.trim()}
              onClick={() => vote("against")}
            >
              Against
            </Button>
            <Input
              size="sm"
              aria-label={`Reason for decision ${decision.number}`}
              placeholder="Why? (needed for Against)"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </div>
          <form
            className="flex flex-wrap items-center gap-1.5"
            onSubmit={(event) => {
              event.preventDefault();
              void pushBack();
            }}
          >
            <Input
              size="sm"
              aria-label={`Push back on decision ${decision.number}`}
              placeholder="Push back: why should the plan change this?"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
            <Button size="xs" variant="outline" type="submit" disabled={busy || !message.trim()}>
              Push back
            </Button>
          </form>
        </>
      ) : null}

      {deciding ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {state.status === "proposed" ? (
            <>
              <Button
                size="xs"
                disabled={busy}
                onClick={() =>
                  void act({ _tag: "decide", pick: state.pick, rule: state.rule }, "keep")
                }
              >
                Decide: keep {shortLabel(state.pick)}
              </Button>
              {others.map((option) => (
                <Button
                  key={option}
                  size="xs"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void act({ _tag: "decide", pick: option, rule: "" }, "switch")}
                  title={option}
                >
                  Switch to {shortLabel(option)}
                </Button>
              ))}
            </>
          ) : (
            <Button
              size="xs"
              variant="outline"
              disabled={busy}
              onClick={() => void act({ _tag: "reopen" }, "reopen")}
            >
              Reopen
            </Button>
          )}
          <select
            aria-label="Hand the decision to"
            className="rounded-md border border-input bg-background px-1.5 py-0.5"
            value={handTo}
            onChange={(event) => setHandTo(event.target.value)}
          >
            <option value="">Hand over to…</option>
            {team.members
              .filter((member) => member.memberId !== me)
              .map((member) => (
                <option key={member.memberId} value={member.memberId}>
                  {member.displayName}
                </option>
              ))}
          </select>
          <Button
            size="xs"
            variant="ghost"
            disabled={busy || handTo === ""}
            onClick={() => void act({ _tag: "handover", to: handTo }, "handover")}
          >
            Hand over
          </Button>
        </div>
      ) : null}
    </div>
  );
}
