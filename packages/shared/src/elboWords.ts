// team-layer: upstream writes "thread", "worktree" and "settle" on screen; Elbo says "chat",
// "project copy" and "done". The words change as the English texts load, so upstream's files keep
// their wording and still merge. Elbo's own name is not done here but by every build
// (scripts/lib/team-branding), before this runs.

type Rule = readonly [RegExp, string];
type Catalog = Readonly<Record<string, unknown>>;

/**
 * GT never looks up its source language, so the source gets a language Elbo does not offer (Latin)
 * and English is looked up like the others. With any kind of "en", or "mul", GT stops translating
 * `<T>` texts in every language; `elboWords.browser.test.tsx` in apps/web watches this.
 */
export const SOURCE_LOCALE = "la";

const ENGLISH: ReadonlyArray<Rule> = [
  [/\b([Aa]) T3(?= threads?\b)/g, "$1n Elbo"],
  [
    /\bT3(?= threads?\b| desktop\b| [Ss]erver\b| process\b| system\b| operations\b| tools?\b)/g,
    "Elbo",
  ],

  [/^Settle$/g, "Mark as done"],
  [/^(Uns|Un-s)ettle$/g, "Not done yet"],
  [/^Un-settling\.\.\.$/g, "Reopening..."],
  [/^Settle \(/g, "Mark as done ("],
  [/^Settle thread$/g, "Mark as done"],
  [/^Un-settle thread$/g, "Not done yet"],
  [/^Thread: Settle$/g, "Chat: Mark as done"],
  [/^Settled(?=,| |$)/g, "Done"],
  [/^Auto-settle behavior$/g, "Mark as done by itself"],
  [/^Auto-settle$/g, "Mark as done by itself"],
  [/^Auto-settle (inactive|merged) threads$/g, "Mark $1 chats as done by themselves"],
  [/^Days of inactivity before auto-settle$/g, "Quiet days before a chat is marked as done"],
  [/^Reset auto-settle/g, "Reset marking as done"],
  [/^Failed to update auto-settle$/g, "Failed to change when chats are marked as done"],
  [/^Failed to undo settle$/g, "Failed to undo “Mark as done”"],
  [/^Failed to settle thread$/g, "Failed to mark the chat as done"],
  [/^Failed to un-settle thread$/g, "Failed to reopen the chat"],
  [/^Undid settle of /g, "Not done any more: "],
  [
    /\bnot support settling yet\. Update the server to use Settle\./g,
    "not support marking chats as done yet. Update the server to use it.",
  ],
  [
    /\bturning auto-settle off per thread\b/g,
    "stopping a single chat from being marked as done by itself",
  ],
  [/\bSettle a thread when\b/g, "Mark a chat as done when"],
  [/\brequests still settle automatically\b/g, "requests still do this by themselves"],
  [/\bfor this long settle automatically\b/g, "for this long are marked as done by themselves"],
  [/\bun-settles a thread automatically\b/g, "reopens a chat by itself"],
  [
    /\bInactivity does not settle threads with\b/g,
    "Quiet days do not mark chats as done if they have",
  ],
  [/\bsettled worktrees\b/g, "copies of done chats"],
  [/\bafter their thread settles\b/g, "after their chat is done"],
  [/\bwhen the thread settles\b/g, "when the chat is done"],
  [/\bon settle\b/g, "when done"],
  [/\bsettled chats\b/g, "done chats"],

  [/\bdeleting a thread and its chat history\b/g, "deleting a chat and its history"],
  [/^Open parent thread in this chat$/g, "Open the main chat here"],

  [/\bsets up worktree threads\b/g, "sets up chats that have their own project copy"],
  [/\ba worktree thread starts\b/g, "a chat with its own project copy starts"],
  [/\b(?:git|project) worktree/g, "project copy"],
  [/\bproject's worktrees\b/g, "project's copies"],
  [/\brepository worktrees\b/g, "repository copies"],
  // An example address such as D:\worktrees keeps its folder name.
  [/(?<![/\\\w])worktrees\b/g, "project copies"],
  [/(?<![/\\\w])Worktrees\b/g, "Project copies"],
  [/(?<![/\\\w])worktree\b/g, "project copy"],
  [/(?<![/\\\w])Worktree\b/g, "Project copy"],

  [/\bthread(s?)\b/g, "chat$1"],
  [/\bThread(s?)\b/g, "Chat$1"],
];

/** One English text in Elbo's words. */
export const elboText = (text: string): string =>
  ENGLISH.reduce((result, [from, to]) => result.replace(from, to), text);

/** Search words of a setting: all lower case, no sentence. Both words must find it. */
const isSearchWords = (text: string): boolean =>
  text === text.toLowerCase() && text.split(" ").length >= 4 && !/[.,:;?!…](?: |$)/.test(text);

/** A placeholder is `[name]` or `[name, kind, branches]`; only its branches are text. */
function rewordPlaceholder(part: ReadonlyArray<unknown>): unknown {
  const [name, kind, branches] = part;
  return part.length < 3 ? part : [name, kind, rewordBranches(branches)];
}

const rewordBranches = (branches: unknown): unknown =>
  typeof branches === "object" && branches !== null && !Array.isArray(branches)
    ? Object.fromEntries(
        Object.entries(branches).map(([key, value]) => [key, rewordContent(value)]),
      )
    : branches;

function rewordElement(element: Readonly<Record<string, unknown>>): unknown {
  // A command or file name is typed as it is written.
  if (element.t === "code") return element;
  const data = element.d as Readonly<Record<string, unknown>> | undefined;
  return {
    ...element,
    ...("c" in element ? { c: rewordContent(element.c) } : {}),
    ...(data?.b === undefined ? {} : { d: { ...data, b: rewordBranches(data.b) } }),
  };
}

/** One catalog text: a string, or a list of strings, placeholders and elements. */
function rewordContent(content: unknown): unknown {
  if (typeof content === "string") return elboText(content);
  if (Array.isArray(content)) {
    return content.map((part) =>
      Array.isArray(part) ? rewordPlaceholder(part) : rewordContent(part),
    );
  }
  return typeof content === "object" && content !== null
    ? rewordElement(content as Readonly<Record<string, unknown>>)
    : content;
}

/** A language's texts, English in Elbo's words. */
export function elboCatalog(catalog: Catalog, locale: string): Catalog {
  if (locale !== "en") return catalog;
  return Object.fromEntries(
    Object.entries(catalog).map(([hash, content]) => {
      const text = rewordContent(content);
      return [
        hash,
        typeof content === "string" && text !== content && isSearchWords(content)
          ? `${content} ${text as string}`
          : text,
      ];
    }),
  );
}
