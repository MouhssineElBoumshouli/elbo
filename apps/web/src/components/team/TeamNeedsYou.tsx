// team-layer: what waits for this person, on top of the project page: their chats, teammates'
// questions, plan decisions, and work to check. Not drawn when nothing waits.
import { taskPullRequest, tasksToCheck } from "@t3tools/client-runtime/state/teamBoard";
import { teamMemberName } from "@t3tools/client-runtime/state/teamMarkers";
import { teamQuestionsForMe } from "@t3tools/client-runtime/state/teamNotes";
import type { TeamTask } from "@t3tools/contracts/team";
import { teamDecisionState, teamDecisionsWaiting } from "@t3tools/contracts/teamDecisions";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";

import { cn } from "~/lib/utils";

import { Button } from "../ui/button";

interface Row {
  readonly key: string;
  readonly title: string;
  readonly detail: string;
  readonly ready: boolean;
  readonly action: { readonly label: string; readonly run: () => void };
}

const CHECKS = { passing: "checks passed", failing: "checks failed" } as const;

function taskToCheckRow(team: TeamFeedTeam, task: TeamTask, review: () => void): Row {
  const pullRequest = taskPullRequest(team, task);
  const checks = pullRequest?.checks;
  return {
    key: task.taskId,
    title: `“${task.title}” is ready for you to check`,
    detail: [
      task.ownerMemberId === null ? "Nobody has it" : teamMemberName(team, task.ownerMemberId),
      ...(pullRequest === null ? [] : [`pull request #${pullRequest.number}`]),
      ...(checks === "passing" || checks === "failing" ? [CHECKS[checks]] : []),
    ].join(" · "),
    ready: checks !== "failing",
    action: { label: "Review", run: review },
  };
}

function decisionRows(team: TeamFeedTeam, openNote: (noteId: string) => void): Row[] {
  if (team.me === null) return [];
  const notes = team.notes ?? [];
  const waiting = teamDecisionsWaiting(notes, team.me);
  const rows = (ids: ReadonlyArray<string>, label: string) =>
    notes.flatMap((note): Row[] => {
      const state = teamDecisionState(note);
      if (state === null || note.decision === null || !ids.includes(note.noteId)) return [];
      return [
        {
          key: note.noteId,
          title: `${label} on “${note.decision.title}”`,
          detail: `Suggested: ${state.pick}`,
          ready: false,
          action: { label, run: () => openNote(note.noteId) },
        },
      ];
    });
  return [...rows(waiting.toDecide, "Decide"), ...rows(waiting.toVote, "Vote")];
}

export function TeamNeedsYou(props: {
  readonly team: TeamFeedTeam;
  readonly waitingChats: ReadonlyArray<{ readonly id: string; readonly title: string }>;
  readonly openChat: (threadId: string) => void;
  /** Shows a note, a question or a decision where it can be answered. */
  readonly openNote: (noteId: string) => void;
  readonly openPullRequests: () => void;
}) {
  const { team } = props;
  const rows: ReadonlyArray<Row> = [
    ...props.waitingChats.map((chat) => ({
      key: chat.id,
      title: "The AI is waiting for your answer",
      detail: chat.title,
      ready: false,
      action: { label: "Answer", run: () => props.openChat(chat.id) },
    })),
    ...teamQuestionsForMe(team).map((note) => ({
      key: note.noteId,
      title: `${teamMemberName(team, note.from)} asked you a question`,
      detail: note.text,
      ready: false,
      action: { label: "Answer", run: () => props.openNote(note.noteId) },
    })),
    ...decisionRows(team, props.openNote),
    ...tasksToCheck(team).map((task) => taskToCheckRow(team, task, props.openPullRequests)),
  ];
  if (rows.length === 0) return null;
  return (
    <section aria-label="Needs you" className="rounded-lg bg-warning/8 px-3.5 py-1">
      <ul className="divide-y divide-warning/15">
        {rows.map((row) => (
          <li key={row.key} className="flex items-center gap-3 py-2.5">
            <span
              aria-hidden
              className={cn(
                "size-1.5 shrink-0 rounded-full",
                row.ready ? "bg-success" : "bg-warning",
              )}
            />
            <div className="min-w-0 grow">
              <div className="truncate text-sm font-medium text-foreground">{row.title}</div>
              <div className="truncate text-xs text-muted-foreground">{row.detail}</div>
            </div>
            <Button size="xs" variant="outline" onClick={row.action.run}>
              {row.action.label}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
