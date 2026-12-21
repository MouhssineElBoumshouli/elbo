// team-layer: the chats a person has open, from every profile, like browser tabs. Pure: the saved
// list goes in, the new list comes out. The order on screen never changes when a chat is opened
// again, so a row stays where the person last clicked it.

export interface OpenChat {
  readonly key: string;
  /** Higher means opened later; the lowest one leaves when the list is full. */
  readonly used: number;
}

export const MAX_OPEN_CHATS = 6;

export function openChat(list: ReadonlyArray<OpenChat>, key: string): ReadonlyArray<OpenChat> {
  const last = Math.max(0, ...list.map((entry) => entry.used));
  const known = list.find((entry) => entry.key === key);
  if (known !== undefined && known.used === last) return list;
  const opened = { key, used: last + 1 };
  if (known !== undefined) return list.map((entry) => (entry.key === key ? opened : entry));
  const oldest = Math.min(...list.map((entry) => entry.used));
  const kept = list.length < MAX_OPEN_CHATS ? list : list.filter((entry) => entry.used !== oldest);
  return [...kept, opened];
}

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
