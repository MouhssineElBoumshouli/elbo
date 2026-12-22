// team-layer: what the Share bar says at each stage.
import type { TeamShareView } from "@t3tools/contracts";

export interface ShareBarWords {
  readonly title: string;
  readonly detail: string;
}

/** "Sara", "Sara and Yassin", "Sara, Yassin and 2 others"; no names is the person's other chat. */
export function sharedByWords(others: ReadonlyArray<string>): string {
  const [first, second, ...rest] = others;
  if (first === undefined) return "your other chat";
  if (second === undefined) return first;
  if (rest.length === 0) return `${first} and ${second}`;
  return `${first}, ${second} and ${rest.length} other${rest.length === 1 ? "" : "s"}`;
}

/** Null: there is nothing to say, so no bar. */
export function shareBarWords(view: TeamShareView): ShareBarWords | null {
  switch (view._tag) {
    case "Nothing":
      return null;
    case "Unshared":
      return {
        title: "Only you have this change",
        detail: "Share it when you're happy with it.",
      };
    case "Fitting":
      return {
        title: `Fitting your change together with the work of ${sharedByWords(view.others)}`,
        detail: "Nothing is shared yet. You can keep working in other chats.",
      };
    case "QuickLook":
      return view.finished
        ? {
            title: "Does this still look right?",
            detail:
              view.replaced === undefined || view.replaced.length === 0
                ? `It now includes the work of ${sharedByWords(view.others)}. Try it, then share.`
                : `In ${view.replaced.slice(0, 3).join(", ")}, your version replaces the one from ${sharedByWords(view.others)}. If theirs should stay too, tell the AI.`,
          }
        : {
            title: "The AI stopped before it was done",
            detail: "Ask it to continue, or go back to your version.",
          };
    case "Shared":
      return { title: "Shared", detail: "This is in the project for everyone." };
  }
}
