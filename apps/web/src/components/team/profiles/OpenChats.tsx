// team-layer: "Open chats" at the top of the sidebar: the chats a person works in now, from every
// profile, each with its profile's picture. Picking one leaves the profile on screen as it is.
// Ctrl+Tab steps through them, as in a browser.
import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import {
  type EnvironmentThreadShell,
  threadRuntimeIsActive,
} from "@t3tools/client-runtime/state/models";
import { resolveThreadActivityTimestamp } from "@t3tools/client-runtime/state/thread-sort";
import { hasUnseenCompletion } from "@t3tools/client-runtime/state/thread-status";
import { LayersIcon, XIcon } from "lucide-react";
import { useEffect } from "react";

import { cn } from "~/lib/utils";
import { useTeamAwaitsUser } from "~/state/teamFeed";
import { useUiStateStore } from "~/uiStateStore";

import { resolveThreadLastVisitedAt } from "../../Sidebar.logic";
import { Button } from "../../ui/button";
import { attentionReason } from "../rail/attention";
import { teamRelativeTime } from "../teamRelativeTime";
import { ProfileIcon } from "./profileLook";
import { profileById, profileIdOf, threadKeyOf } from "./profiles.logic";
import { isPutAway, neighbourChat, twinHint } from "./openChats.logic";
import { closeOpenChat, stayInProfileFor, useOpenChats } from "./openChatsStore";
import type { SidebarProfilesView } from "./useSidebarProfiles";

function chatStatus(
  thread: EnvironmentThreadShell,
  lastVisitedAt: string | undefined,
  teamWaits: boolean,
) {
  if (teamWaits || attentionReason(thread) !== null) {
    return { words: "needs you", dot: "bg-warning" };
  }
  if (threadRuntimeIsActive(thread.runtime)) return { words: "working", dot: "bg-primary" };
  if (hasUnseenCompletion({ ...thread, lastVisitedAt }))
    return { words: "finished", dot: "bg-success" };
  return null;
}

function OpenChatRow(props: {
  readonly view: SidebarProfilesView;
  readonly thread: EnvironmentThreadShell;
  readonly active: boolean;
  /** What tells it from another open chat with the same title. */
  readonly hint: string | null;
  readonly onOpen: () => void;
}) {
  const { view, thread, active } = props;
  const teamWaits = useTeamAwaitsUser(
    thread.environmentId,
    thread.id,
    thread.latestRun?.runId ?? null,
  );
  const visitedHere = useUiStateStore(
    (state) =>
      state.threadLastVisitedAtById[
        scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id))
      ],
  );
  const status = chatStatus(
    thread,
    resolveThreadLastVisitedAt(thread.lastVisitedAt, visitedHere),
    teamWaits,
  );
  const profile = profileById(view.state, profileIdOf(view.state, thread));
  const label = [thread.title, props.hint, profile?.name ?? "no profile", status?.words]
    .filter((part) => part != null)
    .join(", ");
  return (
    <li className="group/open-chat relative list-none">
      <button
        type="button"
        aria-label={label}
        aria-current={active ? "page" : undefined}
        onClick={props.onOpen}
        className={cn(
          "flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-md ps-2.5 pe-8 text-start text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
          active
            ? "bg-sidebar-row-active text-sidebar-foreground"
            : "text-sidebar-foreground hover:bg-sidebar-row-hover",
        )}
      >
        {profile === null ? (
          <LayersIcon aria-hidden className="size-4 shrink-0 text-sidebar-muted-foreground" />
        ) : (
          <ProfileIcon profile={profile} />
        )}
        <span className="min-w-0 flex-1 truncate">{thread.title}</span>
        {props.hint === null ? null : (
          <span className="max-w-[40%] shrink-0 truncate text-xs text-sidebar-muted-foreground">
            {props.hint}
          </span>
        )}
      </button>
      {status === null ? null : (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute end-3 top-1/2 size-1.5 -translate-y-1/2 rounded-full",
            !active && "group-focus-within/open-chat:hidden group-hover/open-chat:hidden",
            status.dot,
          )}
        />
      )}
      {active ? null : (
        <span className="absolute end-1 top-1/2 -translate-y-1/2 opacity-0 focus-within:opacity-100 group-hover/open-chat:opacity-100">
          <Button
            size="icon-xs"
            variant="ghost-muted"
            aria-label={`Take ${thread.title} off this list`}
            onClick={() => closeOpenChat(threadKeyOf(thread))}
          >
            <XIcon />
          </Button>
        </span>
      )}
    </li>
  );
}

export function OpenChats(props: {
  readonly view: SidebarProfilesView;
  readonly routeThreadKey: string | null;
  readonly projectTitle: (thread: EnvironmentThreadShell) => string | null;
  readonly onOpen: (thread: EnvironmentThreadShell) => void;
}) {
  const { view, routeThreadKey, onOpen } = props;
  const list = useOpenChats((store) => store.list);
  const byKey = new Map(view.roots.map((thread) => [threadKeyOf(thread), thread]));
  const chats = list.flatMap(({ key }) => {
    const thread = byKey.get(key);
    return thread === undefined || (isPutAway(thread) && key !== routeThreadKey) ? [] : [thread];
  });
  const shown = view.on && chats.length > 1;
  const twins = chats.map((thread) => ({
    title: thread.title,
    project: props.projectTitle(thread),
    age: teamRelativeTime(resolveThreadActivityTimestamp(thread) ?? thread.createdAt),
  }));

  const open = (thread: EnvironmentThreadShell) => {
    if (threadKeyOf(thread) === routeThreadKey) return;
    stayInProfileFor(threadKeyOf(thread));
    onOpen(thread);
  };

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- a window shortcut, heard before the message box or the terminal uses the key
  useEffect(() => {
    if (!shown) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !event.ctrlKey || event.altKey || event.metaKey) return;
      const next = neighbourChat(chats.map(threadKeyOf), routeThreadKey, event.shiftKey ? -1 : 1);
      const thread = next === null ? undefined : byKey.get(next);
      if (thread === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      open(thread);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  });

  if (!shown) return null;
  return (
    <section
      aria-label="Open chats"
      className="mt-2 border-b border-sidebar-border pb-2"
      data-open-chats=""
    >
      <h2 className="flex h-7 items-center justify-between ps-2.5 pe-2 text-xs font-medium text-sidebar-muted-foreground">
        Open chats
        <span className="font-normal">Ctrl+Tab</span>
      </h2>
      <ul className="flex flex-col gap-px">
        {chats.map((thread, index) => (
          <OpenChatRow
            key={threadKeyOf(thread)}
            view={view}
            thread={thread}
            active={threadKeyOf(thread) === routeThreadKey}
            hint={twinHint(twins[index]!, twins)}
            onOpen={() => open(thread)}
          />
        ))}
      </ul>
    </section>
  );
}
