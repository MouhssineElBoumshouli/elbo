// team-layer: what the Share bar says at each stage.
import type { TeamShareView } from "@t3tools/contracts/teamShare";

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

function quickLookDetail(view: Extract<TeamShareView, { readonly _tag: "QuickLook" }>): string {
  const others = sharedByWords(view.others);
  if (view.replaced !== undefined && view.replaced.length > 0) {
    return `In ${view.replaced.slice(0, 3).join(", ")}, your version replaces the one from ${others}. If theirs should stay too, tell the AI.`;
  }
  const [first, ...more] = view.dropped ?? [];
  if (first !== undefined) {
    const rest = more.length === 0 ? "" : ` and ${more.length} more`;
    return `In ${first.file}, this from ${others} is not there as they wrote it: “${first.line}”${rest}. If it should stay, tell the AI.`;
  }
  return `It now includes the work of ${others}. Try it, then share.`;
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
        detail: view.waitsForYou
          ? "The AI is waiting for your answer in this chat before it can go on."
          : "Nothing is shared yet. You can keep working in other chats.",
      };
    case "QuickLook":
      return view.finished
        ? view.lost !== undefined && view.lost.length > 0
          ? {
              title: `The work of ${sharedByWords(view.others)} is missing`,
              detail: `What they changed in ${view.lost.slice(0, 3).join(", ")} is not in this version. If it should stay, tell the AI to put it back.`,
            }
          : { title: "Does this still look right?", detail: quickLookDetail(view) }
        : {
            title: "The AI stopped before it was done",
            detail: "Ask it to continue, or go back to your version.",
          };
    case "Shared":
      return { title: "Shared", detail: "This is in the project for everyone." };
  }
}

/** The reason alone, when its first words are the notice's own title. */
export const withoutTitle = (reason: string, title: string): string => {
  if (!reason.startsWith(`${title}: `)) return reason;
  const rest = reason.slice(title.length + 2);
  const startsWithFile = /^\S*\.\S/.test(rest);
  return startsWithFile ? rest : `${rest.charAt(0).toUpperCase()}${rest.slice(1)}`;
};
