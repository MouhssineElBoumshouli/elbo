// team-layer: upstream says "thread" and "settle" in its menus and questions; simple mode says "chat"
// and "done", as its buttons do.
import { readTeamSimpleModeNow } from "./simpleMode";

const WHOLE: Record<string, string> = {
  "Settle thread": "Mark as done",
  "Un-settle thread": "Not done yet",
  "Auto-settle behavior": "Mark as done by itself",
};

/** Only the first "thread" of each line: a chat's own title may hold the word too. */
export const chatWords = (text: string): string =>
  WHOLE[text] ??
  text
    .split("\n")
    .map((line) => line.replace(/\bthread\b/i, (word) => (word === "Thread" ? "Chat" : "chat")))
    .join("\n");

export const chatWordsNow = (text: string): string =>
  readTeamSimpleModeNow() ? chatWords(text) : text;

interface MenuEntry {
  readonly label: string;
  readonly children?: ReadonlyArray<MenuEntry>;
}

const renamed = <Item extends MenuEntry>(item: Item): Item => ({
  ...item,
  label: chatWords(item.label),
  ...(item.children === undefined ? {} : { children: item.children.map(renamed) }),
});

export const chatMenuNow = <Item extends MenuEntry>(
  items: ReadonlyArray<Item>,
): ReadonlyArray<Item> => (readTeamSimpleModeNow() ? items.map(renamed) : items);
