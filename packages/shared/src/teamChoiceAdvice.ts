// team-layer: which choice the "someone is editing these files" card marks Recommended, and the one
// line under each choice. Pure: the card passes in what it knows about the other chats.

/** What the card knows about one holder: another chat, or a teammate. */
export interface TeamHolderActivity {
  /** The other chat is running a turn right now. */
  readonly working: boolean;
  /** Its last activity (a turn, a message, a teammate seen), ms; null when unknown. */
  readonly lastActiveAt: number | null;
}

/** Idle this long and nobody is likely to come back to those files soon. */
export const TEAM_LONG_IDLE_MS = 2 * 60 * 60_000;

export type TeamChoiceAdvice =
  | { readonly choice: "wait" }
  | { readonly choice: "goAnyway"; readonly idleMs: number };

/**
 * Wait while any holder is working or was active recently, or when it is not known; "Go anyway"
 * only once every holder has been idle for a long time. Never "Find another way": it changes the
 * task, which only the person can judge.
 */
export function teamChoiceAdvice(
  holders: ReadonlyArray<TeamHolderActivity>,
  now: number,
): TeamChoiceAdvice {
  if (holders.length === 0) return { choice: "wait" };
  let idleMs = Infinity;
  for (const holder of holders) {
    if (holder.working || holder.lastActiveAt === null) return { choice: "wait" };
    idleMs = Math.min(idleMs, Math.max(0, now - holder.lastActiveAt));
  }
  return idleMs >= TEAM_LONG_IDLE_MS ? { choice: "goAnyway", idleMs } : { choice: "wait" };
}

/** "3 hours", "2 days": how long the other chat has been idle. */
function teamIdleWords(ms: number): string {
  const hours = Math.round(ms / (60 * 60_000));
  if (hours < 48) return hours === 1 ? "1 hour" : `${hours} hours`;
  return `${Math.round(hours / 24)} days`;
}

/** `who`: "Sara", "That chat": named in Go anyway's line when it is recommended. */
export function teamChoiceLines(
  advice: TeamChoiceAdvice,
  who = "That chat",
): {
  readonly wait: string;
  readonly anotherWay: string;
  readonly goAnyway: string;
} {
  return {
    wait: "Pause until they're done with these files. Safest.",
    anotherWay: "Do the task without touching those files.",
    goAnyway:
      advice.choice === "goAnyway"
        ? `Both edit the same files; you may need to fix clashes later. ${who} has been idle for ${teamIdleWords(advice.idleMs)}.`
        : "Both edit the same files; you may need to fix clashes later.",
  };
}
