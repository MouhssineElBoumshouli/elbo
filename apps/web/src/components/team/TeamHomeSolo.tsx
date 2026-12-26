// team-layer: what Today shows when the project has no team: its chats, and how to start a team.
import { claimPathsInProject, type TeamHomeChat } from "@t3tools/client-runtime/state/teamHome";
import { threadHolders } from "@t3tools/client-runtime/state/teamMarkers";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";
import { ArrowUpRightIcon, UserPlusIcon } from "lucide-react";
import { useState } from "react";

import { cn } from "~/lib/utils";
import { teamRelativeTime } from "~/components/team/teamRelativeTime";

import { Button } from "../ui/button";
import { MakeTeamProject } from "./onboarding/MakeTeamProject";
import { Muted, pathList, Section } from "./TeamHomeParts";

const MAX_RECENT_CHATS = 6;

function threadActivityMs(shell: EnvironmentThreadShell): number {
  const raw = shell.latestRun?.completedAt ?? shell.updatedAt ?? shell.createdAt;
  const parsed = typeof raw === "string" ? Date.parse(raw) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : 0;
}

export function SoloChats(props: {
  readonly chats: ReadonlyArray<{
    readonly shell: EnvironmentThreadShell;
    readonly chat: TeamHomeChat;
  }>;
  readonly team: TeamFeedTeam | null;
  readonly pathPrefix: string;
  readonly openChat: (threadId: string) => void;
}) {
  const { team } = props;
  const [showAll, setShowAll] = useState(false);
  const titles = new Map(props.chats.map((entry) => [entry.chat.key, entry.chat.title]));
  // Sort priority: waiting for you -> actively running -> most recently active.
  const sorted = [...props.chats].sort((a, b) => {
    const score = (entry: (typeof props.chats)[number]) =>
      entry.chat.awaitsYou ? 2 : entry.chat.working ? 1 : 0;
    const diff = score(b) - score(a);
    if (diff !== 0) return diff;
    return threadActivityMs(b.shell) - threadActivityMs(a.shell);
  });
  const shown = showAll ? sorted : sorted.slice(0, MAX_RECENT_CHATS);

  if (shown.length === 0) {
    return (
      <Muted>
        No chats in this project yet. Click New chat in the header to start your first conversation.
      </Muted>
    );
  }
  return (
    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
      {shown.map(({ shell, chat }) => {
        const claims =
          team?.claims.filter(
            (claim) => `${claim.thread.environmentId}/${claim.thread.threadId}` === chat.key,
          ) ?? [];
        const paths = [
          ...new Set(claims.flatMap((claim) => claimPathsInProject(claim, props.pathPrefix))),
        ];
        const overlaps =
          team === null
            ? []
            : threadHolders(team, {
                environmentId: shell.environmentId,
                threadId: shell.id,
              }).flatMap((holder) =>
                holder.kind === "chat"
                  ? [titles.get(`${holder.environmentId}/${holder.threadId}`) ?? "another chat"]
                  : [],
              );
        const status = chat.awaitsYou
          ? "Waiting for you"
          : chat.working
            ? "Running"
            : chat.failed
              ? "Failed"
              : "Recent";
        const updatedLabel = shell.updatedAt ? teamRelativeTime(shell.updatedAt) : null;
        return (
          <button
            key={chat.key}
            type="button"
            onClick={() => props.openChat(shell.id)}
            className={cn(
              "group flex min-w-0 cursor-pointer flex-col gap-1.5 rounded-lg border bg-background/75 p-3 text-left text-xs transition-colors hover:border-border hover:bg-accent/55 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
              overlaps.length > 0 || chat.awaitsYou
                ? "border-warning/45"
                : chat.working
                  ? "border-primary/40"
                  : "border-border/70",
            )}
          >
            <div className="flex items-center gap-2">
              <span
                aria-hidden
                className={cn(
                  "size-1.5 shrink-0 rounded-full",
                  chat.awaitsYou
                    ? "bg-warning"
                    : chat.working
                      ? "bg-primary"
                      : chat.failed
                        ? "bg-destructive"
                        : "bg-muted-foreground/35",
                )}
              />
              <span className="grow truncate text-sm font-medium text-foreground">
                {chat.title}
              </span>
              <ArrowUpRightIcon
                className="size-3.5 shrink-0 text-muted-foreground/60 opacity-0 transition-opacity group-hover:opacity-100"
                aria-hidden
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-2xs text-muted-foreground">
              <span
                className={cn(
                  "font-medium",
                  chat.awaitsYou
                    ? "text-warning-foreground"
                    : chat.working
                      ? "text-primary"
                      : chat.failed
                        ? "text-destructive"
                        : "text-muted-foreground",
                )}
              >
                {status}
              </span>
              {updatedLabel ? <span className="tabular-nums">{updatedLabel}</span> : null}
            </div>
            {pathList(paths) !== null ? (
              <div className="truncate font-mono text-2xs text-muted-foreground">
                {pathList(paths)}
              </div>
            ) : null}
            {overlaps.length > 0 ? (
              <div className="truncate text-warning-foreground">
                Overlaps {overlaps.map((entry) => `"${entry}"`).join(", ")}
              </div>
            ) : null}
          </button>
        );
      })}
      {sorted.length > MAX_RECENT_CHATS ? (
        <Button
          size="xs"
          variant="ghost-muted"
          className="col-span-full justify-self-start"
          aria-expanded={showAll}
          onClick={() => setShowAll((all) => !all)}
        >
          {showAll ? "Show fewer" : `Show all ${sorted.length} chats`}
        </Button>
      ) : null}
    </div>
  );
}

/** Solo: turn the project into a team project or join an existing team. */
export function MakeTeamSection(props: {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
  readonly projectTitle?: string | undefined;
  readonly isScratch: boolean;
  readonly onJoinTeam: () => void;
}) {
  return (
    <Section title="Team collaboration">
      <Muted>
        {props.isScratch
          ? "Switch to a real project folder to share file claims, tasks, notes and handoffs with teammates via a private GitHub repo."
          : "Share live file claims, tasks, notes and handoffs with teammates through a private GitHub repo. Nothing is shared until you confirm."}
      </Muted>
      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        {props.isScratch ? null : (
          <MakeTeamProject
            environmentId={props.environmentId}
            projectId={props.projectId}
            projectTitle={props.projectTitle}
          />
        )}
        <Button size="compact" variant="ghost" onClick={props.onJoinTeam}>
          <UserPlusIcon className="size-3.5" />
          Join an existing team
        </Button>
      </div>
    </Section>
  );
}
