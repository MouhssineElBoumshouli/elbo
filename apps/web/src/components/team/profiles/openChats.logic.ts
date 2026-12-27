// team-layer: the chats a person has open, from every profile, like browser tabs. Pure: the saved
// list goes in, the new list comes out. The order on screen never changes when a chat is opened
// again, so a row stays where the person last clicked it.

export interface OpenChat {
  readonly key: string;
  /** Higher means opened later; the lowest one leaves when the list is full. */
  readonly used: number;
}

export const MAX_OPEN_CHATS = 6;

/** `isGone` tells a chat that was deleted, archived or finished: it leaves before any other. */
export function openChat(
  list: ReadonlyArray<OpenChat>,
  key: string,
  isGone: (key: string) => boolean = () => false,
): ReadonlyArray<OpenChat> {
  const last = Math.max(0, ...list.map((entry) => entry.used));
  const known = list.find((entry) => entry.key === key);
  if (known !== undefined && known.used === last) return list;
  const opened = { key, used: last + 1 };
  if (known !== undefined) return list.map((entry) => (entry.key === key ? opened : entry));
  if (list.length < MAX_OPEN_CHATS) return [...list, opened];
  const gone = list.filter((entry) => isGone(entry.key));
  const leaves = Math.min(...(gone.length > 0 ? gone : list).map((entry) => entry.used));
  return [...list.filter((entry) => entry.used !== leaves), opened];
}

/** A chat the person put away; it stays on the list only while it is the one on screen. */
export const isPutAway = (chat: {
  readonly archivedAt?: unknown;
  readonly settledOverride?: string | null;
}) => chat.archivedAt != null || chat.settledOverride === "settled";

export const closeChat = (list: ReadonlyArray<OpenChat>, key: string): ReadonlyArray<OpenChat> =>
  list.filter((entry) => entry.key !== key);

/** What an older or damaged save reads as: only entries of the right shape. */
export function readOpenChats(stored: string | null): ReadonlyArray<OpenChat> {
  try {
    const parsed: unknown = JSON.parse(stored ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (entry): entry is OpenChat =>
          typeof entry?.key === "string" && Number.isFinite(entry?.used),
      )
      .slice(-MAX_OPEN_CHATS);
  } catch {
    return [];
  }
}

/** The chat `by` steps from the open one, around the end; the first when none of them is open. */
export function neighbourChat(
  keys: ReadonlyArray<string>,
  current: string | null,
  by: -1 | 1,
): string | null {
  if (keys.length === 0) return null;
  const at = current === null ? -1 : keys.indexOf(current);
  if (at < 0) return keys[0]!;
  return keys[(at + by + keys.length) % keys.length]!;
}

interface Twin {
  readonly title: string;
  readonly project: string | null;
  /** How long ago it was used, in words. */
  readonly age: string;
}

/** What tells a chat from others with its title: the project, or its age where that is the same. */
export function twinHint(chat: Twin, chats: ReadonlyArray<Twin>): string | null {
  const twins = chats.filter((other) => other.title === chat.title);
  if (twins.length < 2) return null;
  const sameProject = twins.filter((other) => other.project === chat.project).length > 1;
  return sameProject || chat.project === null ? chat.age : chat.project;
}
