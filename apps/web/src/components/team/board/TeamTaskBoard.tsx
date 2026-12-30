// team-layer: the task list on Team home / Today. Everything shown comes from the team feed; each
// action is one `team.task` call and the feed brings the result back. Tasks also move by themselves
// as their chat gets on (server: TeamTaskProgress.ts).
import { boardColumns, boardHasPlan, nextToStart } from "@t3tools/client-runtime/state/teamBoard";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import type { TeamTask } from "@t3tools/contracts/team";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";
import { taskStartMessage } from "@t3tools/contracts/teamTaskStart";
import type { TeamTaskInput } from "@t3tools/contracts/teamTasks";
import { useNavigate } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import { useState } from "react";

import { useComposerDraftStore } from "~/composerDraftStore";
import { useNewThreadHandler } from "~/hooks/useHandleNewThread";
import { teamFeed } from "~/state/teamFeed";
import { useAtomCommand } from "~/state/use-atom-command";

import { Button } from "../../ui/button";
import { toastManager } from "../../ui/toast";
import { useOpenPlan } from "../planning/useOpenPlan";
import { useUnsavedPlan } from "../planning/useUnsavedPlan";
import { Section } from "../TeamHomeParts";
import { readKeptText } from "../useKeptText";
import { TaskForm, taskDraftKey } from "./TaskForm";
import { type TaskChat, TaskRow } from "./TaskRow";
import { unsentDraft } from "./unsentDraft";

const LIST_ORDER = ["in_progress", "in_review", "todo", "done"] as const;

function useTaskAction(environmentId: EnvironmentId) {
  const task = useAtomCommand(teamFeed.task, { reportFailure: false });
  return async (input: TeamTaskInput) => {
    const result = await task({ environmentId, input });
    if (result._tag !== "Failure") return true;
    if (!isAtomCommandInterrupted(result)) {
      const error = squashAtomCommandFailure(result);
      toastManager.add({
        type: "error",
        title: "The task was not changed",
        description: error instanceof Error ? error.message : "Try again.",
      });
    }
    return false;
  };
}

export function TeamTaskBoard(props: {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
  readonly team: TeamFeedTeam;
  /** This project's chats on this computer, by thread id. */
  readonly chats: ReadonlyMap<string, TaskChat>;
  readonly openChat: (threadId: string) => void;
  readonly openPullRequests: () => void;
}) {
  const { environmentId, projectId, team } = props;
  const { teamId } = team;
  const act = useTaskAction(environmentId);
  const openPlan = useOpenPlan();
  const newThread = useNewThreadHandler();
  const navigate = useNavigate();
  const [adding, setAdding] = useState(() => readKeptText(taskDraftKey(teamId)) !== "");
  const columns = boardColumns(team);
  const [showDone, setShowDone] = useState(false);
  // What is under way first; a group without tasks is not drawn.
  const shownColumns = LIST_ORDER.flatMap((status) =>
    columns.filter((column) => column.status === status && column.tasks.length > 0),
  );
  const empty = shownColumns.length === 0;
  const next = nextToStart(team);
  const planWaits = useUnsavedPlan(environmentId, projectId);

  const start = async (task: TeamTask) => {
    const prompt = taskStartMessage(task, team.solo);
    const waiting = unsentDraft(useComposerDraftStore.getState(), {
      projectId,
      prompt,
      threadId: task.thread?.threadId ?? null,
    });
    if (waiting !== null) {
      await navigate({ to: "/draft/$draftId", params: { draftId: waiting } });
      return;
    }
    const opened = await newThread({ environmentId, projectId }, { prompt });
    if (opened === null) return;
    await act({
      _tag: "start",
      teamId,
      taskId: task.taskId,
      thread: { environmentId, threadId: opened.threadId },
    });
  };

  const planButton = (
    <Button
      size="xs"
      variant={empty ? "outline" : "ghost"}
      onClick={() => void openPlan(environmentId, projectId)}
    >
      {planWaits
        ? "Open your unsaved plan"
        : boardHasPlan(team)
          ? "Plan the next part"
          : team.solo
            ? "Plan the project"
            : "Plan it together"}
    </Button>
  );

  return (
    <Section
      title="Tasks"
      action={
        <>
          {empty ? null : planButton}
          {/* A kept draft opens the form by itself; a click here must not close it. */}
          {adding ? null : (
            <Button size="xs" variant="outline" onClick={() => setAdding(true)}>
              <PlusIcon className="size-3.5" />
              Add task
            </Button>
          )}
        </>
      }
    >
      {adding ? (
        <TaskForm
          team={team}
          onSave={(task) => act({ _tag: "add", teamId, ...task })}
          onClose={() => setAdding(false)}
        />
      ) : null}
      {empty ? (
        <div className="flex flex-col items-start gap-2 text-xs" data-team-board="empty">
          <p className="text-sm font-medium">
            {planWaits ? "Your plan is not saved yet" : "Start with a plan"}
          </p>
          <p className="max-w-prose leading-relaxed text-muted-foreground">
            {planWaits
              ? "Its tasks appear here once you look it over and save it."
              : team.solo
                ? "Say what you want to make in your own words, then answer a few questions, one at a time. The AI makes the technical choices and a second check looks for mistakes. It starts with a small version you can open and try; the rest becomes the tasks here."
                : "One person says what you want to make in their own words, then answers a few questions, one at a time. The AI makes the technical choices and a second check looks for mistakes. It starts with a small version you can open and try. Once that runs, everyone has a task here, split so two people do not work in the same place at the same time."}
          </p>
          {planButton}
        </div>
      ) : (
        <div className="flex flex-col gap-5" data-team-board="">
          {shownColumns.map((column) => (
            <section key={column.status} aria-label={column.title} className="min-w-0">
              {column.status === "done" ? (
                <Button
                  size="xs"
                  variant="ghost-muted"
                  className="-ms-2"
                  aria-expanded={showDone}
                  onClick={() => setShowDone((shown) => !shown)}
                >
                  {showDone ? "Hide done" : `Done (${column.tasks.length})`}
                </Button>
              ) : (
                <h3 className="pb-1.5 text-xs text-muted-foreground">{column.title}</h3>
              )}
              {column.status === "done" && !showDone ? null : (
                <ul className="divide-y divide-border border-t border-border">
                  {column.tasks.map((task) => (
                    <TaskRow
                      key={task.taskId}
                      task={task}
                      team={team}
                      chat={
                        task.thread?.environmentId === environmentId
                          ? props.chats.get(task.thread.threadId)
                          : undefined
                      }
                      next={task.taskId === next?.taskId}
                      onStart={() => start(task)}
                      onOpenChat={props.openChat}
                      onReview={props.openPullRequests}
                      onChange={(change) =>
                        act({ _tag: "change", teamId, taskId: task.taskId, ...change })
                      }
                      onDelete={() => act({ _tag: "delete", teamId, taskId: task.taskId })}
                    />
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      )}
    </Section>
  );
}
