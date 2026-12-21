// team-layer: "Needs you" on Team home: your chats that wait, teammates' questions, plan decisions,
// and work to check.
import { taskPullRequest, tasksToCheck } from "@t3tools/client-runtime/state/teamBoard";
import { teamMemberName } from "@t3tools/client-runtime/state/teamMarkers";
import { teamQuestionsForMe } from "@t3tools/client-runtime/state/teamNotes";
import {
  teamDecisionsWaiting,
  teamDecisionsWaitingText,
  type TeamFeedTeam,
  type TeamTask,
} from "@t3tools/contracts";

import { cn } from "~/lib/utils";

import { Button } from "../ui/button";
import { Muted, Section } from "./TeamHomeParts";

interface Row {
  readonly key: string;
  readonly title: string;
  readonly detail: string;
  readonly ready: boolean;
  readonly action: { readonly label: string; readonly run: () => void } | null;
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

const showWaitingDecisions = () =>
  document
    .querySelector("[data-team-decisions-waiting]")
    ?.scrollIntoView({ block: "start", behavior: "smooth" });

export function TeamNeedsYou(props: {
  readonly team: TeamFeedTeam;
  readonly waitingChats: ReadonlyArray<{ readonly id: string; readonly title: string }>;
  readonly openChat: (threadId: string) => void;
  readonly openPullRequests: () => void;
}) {
  const { team } = props;
  const decisions =
    team.me === null
      ? null
      : teamDecisionsWaitingText(teamDecisionsWaiting(team.notes ?? [], team.me));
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
      action: null,
    })),
    ...(decisions === null
      ? []
      : [
          {
            key: "decisions",
            title: decisions,
            detail: "The team is waiting for your answer",
            ready: false,
            action: { label: "Decide", run: showWaitingDecisions },
          },
        ]),
    ...tasksToCheck(team).map((task) => taskToCheckRow(team, task, props.openPullRequests)),
  ];
  return (
    <Section title="Needs you" {...(rows.length > 0 ? { aside: String(rows.length) } : {})}>
      {rows.length === 0 ? (
        <Muted>Nothing needs you right now.</Muted>
      ) : (
        <ul className="divide-y divide-border/60 overflow-hidden rounded-lg border border-border/70">
          {rows.map((row) => (
            <li key={row.key} className="flex items-center gap-3 px-3 py-2 text-xs">
              <span
                aria-hidden
                className={cn(
                  "size-1.5 shrink-0 rounded-full",
                  row.ready ? "bg-success" : "bg-warning",
                )}
              />
              <div className="min-w-0 grow">
                <div className="truncate text-sm text-foreground">{row.title}</div>
                <div className="truncate text-muted-foreground">{row.detail}</div>
              </div>
              {row.action === null ? null : (
                <Button size="xs" variant="outline" onClick={row.action.run}>
                  {row.action.label}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
