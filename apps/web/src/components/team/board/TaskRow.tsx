// team-layer: one task in the list, with the one thing to do next and a menu for the rest.
import {
  TASK_STATUS_WORDS,
  TASK_STATUSES,
  taskPullRequest,
  waitsForFirstVersion,
} from "@t3tools/client-runtime/state/teamBoard";
import {
  holderHue,
  holderInitials,
  teamMemberName,
} from "@t3tools/client-runtime/state/teamMarkers";
import type { TeamMemberId, TeamTask, TeamTaskStatus } from "@t3tools/contracts/team";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";
import { taskDetail, taskDetailLine, taskNoteWith } from "@t3tools/contracts/teamTaskStart";
import { EllipsisIcon } from "lucide-react";
import { useState } from "react";

import { cn } from "~/lib/utils";
import { ensureLocalApi } from "~/localApi";

import { Button } from "../../ui/button";
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from "../../ui/menu";
import { TeamFace } from "../TeamHolderMarks";
import { hasTaskDraft, TaskForm } from "./TaskForm";

export interface TaskChat {
  readonly id: string;
  readonly working: boolean;
  readonly awaitsYou: boolean;
}

export interface TaskChange {
  readonly title?: string;
  readonly note?: string;
  readonly status?: TeamTaskStatus;
  readonly ownerMemberId?: TeamMemberId | null;
}

interface TaskRowProps {
  readonly task: TeamTask;
  readonly team: TeamFeedTeam;
  /** The task's chat, when it is on this computer and has been sent. */
  readonly chat: TaskChat | undefined;
  /** The next task to start: the only "Start" that stands out. */
  readonly next: boolean;
  readonly onStart: () => Promise<void>;
  readonly onOpenChat: (threadId: string) => void;
  readonly onReview: () => void;
  readonly onChange: (change: TaskChange) => Promise<boolean>;
  readonly onDelete: () => Promise<boolean>;
}

export function TaskRow(props: TaskRowProps) {
  const { task, team, chat } = props;
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(() => hasTaskDraft(team.teamId, task.taskId));
  const during = (work: Promise<unknown>) => {
    setBusy(true);
    void work.finally(() => setBusy(false));
  };
  const owner = team.members.find((member) => member.memberId === task.ownerMemberId);
  const done = task.status === "done";
  const detail = taskDetail(task);
  const shownDetail = taskDetailLine(task);
  const pullRequest = taskPullRequest(team, task);
  const live = done || chat === undefined || !(chat.awaitsYou || chat.working) ? null : chat;
  const who = team.solo
    ? null
    : task.ownerMemberId === null
      ? "Nobody yet"
      : task.ownerMemberId === team.me
        ? "You"
        : teamMemberName(team, task.ownerMemberId);

  const status =
    live === null
      ? waitsForFirstVersion(team, task)
        ? [who, "after the first version"].filter(Boolean).join(" · ")
        : who
      : live.awaitsYou
        ? "Waiting for you"
        : "Working";
  const remove = async () => {
    const others = team.solo ? "" : " It goes away for everyone in the team.";
    const confirmed = await ensureLocalApi().dialogs.confirm(
      `Delete the task "${task.title}"?\nIts chat and files stay.${others}`,
    );
    if (confirmed) during(props.onDelete());
  };
  if (editing) {
    return (
      <li className="py-2.5">
        <TaskForm
          team={team}
          task={{ ...task, note: detail }}
          onSave={({ note, ...change }) =>
            props.onChange({ ...change, note: taskNoteWith(task, note) })
          }
          onClose={() => setEditing(false)}
        />
      </li>
    );
  }
  const facts = [status, pullRequest === null ? null : `#${pullRequest.number}`].filter(Boolean);

  return (
    <li className="flex items-center gap-3 py-2.5 text-xs text-muted-foreground">
      {team.solo ? null : owner === undefined ? (
        <span aria-hidden className="size-5 shrink-0 rounded-full border border-dashed" />
      ) : (
        <TeamFace
          initials={holderInitials(owner.displayName)}
          hue={holderHue(`member:${owner.memberId}`)}
          size="md"
        />
      )}
      <div className="min-w-0 grow">
        <p
          className={cn(
            "break-words text-sm",
            done ? "text-muted-foreground" : "font-medium text-foreground",
          )}
        >
          {task.title}
        </p>
        {shownDetail === null || done ? null : (
          <p className="line-clamp-3 whitespace-pre-line break-words">{shownDetail}</p>
        )}
        {facts.length === 0 ? null : (
          <p className="flex items-center gap-1.5">
            {live === null ? null : (
              <span
                aria-hidden
                className={cn(
                  "size-1.5 rounded-full",
                  live.awaitsYou ? "bg-warning" : "bg-primary",
                )}
              />
            )}
            {facts.join(" · ")}
          </p>
        )}
      </div>
      <NextStep {...props} busy={busy} during={during} />
      <TaskMenu
        task={task}
        team={team}
        busy={busy}
        onChange={(change) => during(props.onChange(change))}
        onEdit={() => setEditing(true)}
        onDelete={() => void remove()}
      />
    </li>
  );
}

/** The one button a row shows: what this person would do with the task now. */
function NextStep(
  props: TaskRowProps & {
    readonly busy: boolean;
    readonly during: (work: Promise<unknown>) => void;
  },
) {
  const { task, team, chat } = props;
  const button = (label: string, primary: boolean, run: () => void) => (
    <Button
      size="xs"
      variant={primary ? "default" : "outline"}
      disabled={props.busy || team.me === null}
      onClick={run}
    >
      {label}
    </Button>
  );
  if (task.status === "done") return null;
  if (chat !== undefined) {
    return button(chat.awaitsYou ? "Answer" : "Open chat", chat.awaitsYou, () =>
      props.onOpenChat(chat.id),
    );
  }
  if (team.solo || task.ownerMemberId === team.me) {
    const waits = waitsForFirstVersion(team, task);
    return button(waits ? "Start anyway" : "Start", props.next, () =>
      props.during(props.onStart()),
    );
  }
  if (task.status === "in_review") return button("Review", false, props.onReview);
  return task.ownerMemberId === null
    ? button("Take it", false, () => props.during(props.onChange({ ownerMemberId: team.me })))
    : null;
}

function TaskMenu(props: {
  readonly task: TeamTask;
  readonly team: TeamFeedTeam;
  readonly busy: boolean;
  readonly onChange: (change: TaskChange) => void;
  readonly onEdit: () => void;
  readonly onDelete: () => void;
}) {
  const { task, team } = props;
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            size="icon-micro"
            variant="ghost-muted"
            disabled={props.busy || team.me === null}
            aria-label={`Change "${task.title}"`}
          />
        }
      >
        <EllipsisIcon className="size-3.5" />
      </MenuTrigger>
      <MenuPopup align="end">
        <MenuItem onClick={props.onEdit}>Edit</MenuItem>
        <MenuSeparator />
        {TASK_STATUSES.filter((status) => status !== task.status).map((status) => (
          <MenuItem key={status} onClick={() => props.onChange({ status })}>
            Move to “{TASK_STATUS_WORDS[status]}”
          </MenuItem>
        ))}
        {team.solo ? null : <MenuSeparator />}
        {team.solo
          ? null
          : team.members
              .filter((member) => member.memberId !== task.ownerMemberId)
              .map((member) => (
                <MenuItem
                  key={member.memberId}
                  onClick={() => props.onChange({ ownerMemberId: member.memberId })}
                >
                  Give to {member.memberId === team.me ? "me" : member.displayName}
                </MenuItem>
              ))}
        {team.solo || task.ownerMemberId === null ? null : (
          <MenuItem onClick={() => props.onChange({ ownerMemberId: null })}>
            Give to nobody
          </MenuItem>
        )}
        <MenuSeparator />
        <MenuItem variant="destructive" onClick={props.onDelete}>
          Delete
        </MenuItem>
      </MenuPopup>
    </Menu>
  );
}
