// team-layer: what the sidebar needs to draw profiles, and the upkeep behind them: a chat started
// in a profile is filed there, and opening a chat shows its profile.
import {
  type EnvironmentThreadShell,
  threadRuntimeIsActive,
} from "@t3tools/client-runtime/state/models";
import { filterVisibleThreadListThreads } from "@t3tools/client-runtime/state/thread-list";
import { useEffect, useRef } from "react";

import { useClientSettings } from "~/hooks/useSettings";
import type { SidebarProjectSnapshot } from "~/sidebarProjectGrouping";

import { useAttention } from "../rail/useAttention";
import {
  currentProfile,
  draftInCurrentProfile,
  fileNewChats,
  followChat,
  hasProfiles,
  inCurrentProfile,
  profileById,
  profileFolders,
  profileIdOf,
  threadKeyOf,
  waitingByProfile,
} from "./profiles.logic";
import { isPutAway } from "./openChats.logic";
import { noteChatOpened, takeStaysInProfile } from "./openChatsStore";
import { changeProfiles, startedFromFolder } from "./profileStore";

/** The chat whose profile was shown last; kept when the sidebar is drawn anew. */
let followedChat: string | null = null;

export function useSidebarProfiles(input: {
  readonly threads: ReadonlyArray<EnvironmentThreadShell>;
  readonly delegatedUnderParent: ReadonlySet<string>;
  readonly projectOf: (
    thread: EnvironmentThreadShell,
  ) => { readonly isScratch?: boolean | undefined; readonly createdAt?: string } | undefined;
  readonly routeThreadKey: string | null;
}) {
  const { threads, delegatedUnderParent, projectOf, routeThreadKey } = input;
  const state = useClientSettings((settings) => settings.sidebarProfiles);
  const on = hasProfiles(state);
  const attention = useAttention();
  const roots = filterVisibleThreadListThreads(threads, {
    scopedProjectKeys: null,
    delegatedUnderParent,
  });
  const seenRef = useRef<Set<string> | null>(null);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- chats are also started by the palette, links and other devices; the list is the one place that sees them all
  useEffect(() => {
    if (!on) return;
    const known = roots.filter((thread) => projectOf(thread) !== undefined);
    const seen = seenRef.current;
    const appeared = seen === null ? [] : known.filter((thread) => !seen.has(threadKeyOf(thread)));
    seenRef.current = new Set([...(seen ?? []), ...known.map(threadKeyOf)]);
    const opened =
      routeThreadKey === null || routeThreadKey === followedChat
        ? undefined
        : known.find((thread) => threadKeyOf(thread) === routeThreadKey);
    if (opened) {
      followedChat = routeThreadKey;
      const here = new Set(
        known.filter((thread) => !isPutAway(thread)).map((thread) => threadKeyOf(thread)),
      );
      noteChatOpened(threadKeyOf(opened), (key) => !here.has(key));
    }
    if (appeared.length === 0 && !opened) return;
    const follows = opened !== undefined && !takeStaysInProfile(routeThreadKey);
    changeProfiles((saved) => {
      const filed = fileNewChats(
        saved,
        appeared.map((thread) => ({
          environmentId: thread.environmentId,
          id: thread.id,
          projectId: thread.projectId,
          createdAt: thread.createdAt,
          isScratch: projectOf(thread)?.isScratch === true,
          projectCreatedAt: projectOf(thread)?.createdAt,
        })),
        Date.now(),
        (thread) => startedFromFolder(threadKeyOf(thread)),
        threads.filter((thread) => !appeared.includes(thread)),
      );
      return follows ? followChat(filed, opened) : filed;
    });
  }, [on, projectOf, roots, routeThreadKey, threads]);

  return {
    on,
    state,
    current: currentProfile(state),
    roots,
    waiting: waitingByProfile(
      state,
      on ? roots.filter((thread) => attention(thread) !== null) : [],
    ),
    /** The profile a search result is in. */
    nameFor: (thread: EnvironmentThreadShell) =>
      profileById(state, profileIdOf(state, thread))?.name ?? null,
    /** The chats of the profile on screen. */
    own: (listed: readonly EnvironmentThreadShell[]) =>
      listed.filter((thread) => inCurrentProfile(state, thread)),
    ownDraft: (draft: { readonly environmentId: string; readonly projectId: string }) =>
      draftInCurrentProfile(state, draft),
    /** Chats that wait or work now on top, the rest in their folders. No chat is in both. */
    arrange: (
      groups: readonly SidebarProjectSnapshot[],
      active: readonly EnvironmentThreadShell[],
    ) => {
      const isNow = (thread: EnvironmentThreadShell) =>
        attention(thread) !== null || threadRuntimeIsActive(thread.runtime);
      const waitingFirst = (thread: EnvironmentThreadShell) => (attention(thread) === null ? 1 : 0);
      const now = active.filter(isNow).toSorted((a, b) => waitingFirst(a) - waitingFirst(b));
      return {
        now,
        /** The first this many chats of `now` wait for the person; the rest are running. */
        waitingCount: now.filter((thread) => waitingFirst(thread) === 0).length,
        folders: profileFolders({
          state,
          groups,
          threads: active.filter((thread) => !isNow(thread)),
        }),
      };
    },
  };
}

export type SidebarProfilesView = ReturnType<typeof useSidebarProfiles>;
