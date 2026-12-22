// team-layer: the order of the "@" menu. The box says "type @ to point at a file", so a file whose
// name starts with what was typed comes before chats that only mention the word. Pure.
const baseName = (path: string) => path.slice(path.lastIndexOf("/") + 1).toLowerCase();

export function filesFirst<Entry extends { readonly path: string }>(
  entries: ReadonlyArray<Entry>,
  query: string,
): { readonly first: ReadonlyArray<Entry>; readonly rest: ReadonlyArray<Entry> } {
  const typed = query.trim().toLowerCase();
  if (typed === "") return { first: [], rest: entries };
  const named = (entry: Entry) => baseName(entry.path).startsWith(typed);
  return { first: entries.filter(named), rest: entries.filter((entry) => !named(entry)) };
}
