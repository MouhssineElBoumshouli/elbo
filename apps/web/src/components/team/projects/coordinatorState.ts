// team-layer: what the project page's Coordinator card shows (PROJECTS_PLAN.md slice 2).

/** A chat of this project on this computer, as the page sees it. */
export interface ProjectChat {
  readonly id: string;
  readonly title: string;
  readonly working: boolean;
  readonly awaitsYou: boolean;
}

export type CoordinatorStatus = "Working" | "Needs you" | "Ready";

export type CoordinatorState =
  | { readonly kind: "none" }
  | { readonly kind: "ready"; readonly chat: ProjectChat; readonly status: CoordinatorStatus };

export const projectChatsById = (
  chats: ReadonlyArray<{
    readonly shell: { readonly id: string };
    readonly chat: Omit<ProjectChat, "id">;
  }>,
): ReadonlyMap<string, ProjectChat> =>
  new Map(
    chats.map(({ shell, chat }) => [
      shell.id,
      { id: shell.id, title: chat.title, working: chat.working, awaitsYou: chat.awaitsYou },
    ]),
  );

/** A stored coordinator whose chat is gone (never sent, deleted, archived) counts as none. */
export function coordinatorState(
  threadId: string | null,
  chats: ReadonlyMap<string, ProjectChat>,
): CoordinatorState {
  const chat = threadId === null ? undefined : chats.get(threadId);
  if (chat === undefined) return { kind: "none" };
  const status = chat.awaitsYou ? "Needs you" : chat.working ? "Working" : "Ready";
  return { kind: "ready", chat, status };
}
