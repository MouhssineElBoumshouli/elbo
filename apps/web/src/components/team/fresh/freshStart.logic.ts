// team-layer: when a chat is long enough to offer a "Fresh start", and what the notice says.
const LONG_CHAT_TOKENS = 120_000;
/**
 * A new session can already start with 60k tokens (instructions, skills, connected apps), so a
 * smaller window would be offered a fresh start right after one.
 */
const SMALLEST_WINDOW = 200_000;
/** "Not now" asks again once the chat has grown by half of what made it long. */
const ASK_AGAIN_GROWTH = 0.5;
const BREAK_MS = 60 * 60_000;

export interface ChatSize {
  readonly usedTokens: number;
  readonly maxTokens?: number | null | undefined;
  readonly updatedAt: string;
}

/** `putOffAt` is the chat's size when the person last said "Not now". */
export function offersFreshStart(size: ChatSize, putOffAt: number | undefined): boolean {
  if ((size.maxTokens ?? SMALLEST_WINDOW) < SMALLEST_WINDOW) return false;
  if (size.usedTokens < LONG_CHAT_TOKENS) return false;
  // A chat that shrank since (compacted, or started fresh) is a new case.
  if (putOffAt === undefined || size.usedTokens < putOffAt) return true;
  return size.usedTokens >= putOffAt + LONG_CHAT_TOKENS * ASK_AGAIN_GROWTH;
}

export function freshStartWords(size: ChatSize, nowMs: number) {
  const back = nowMs - Date.parse(size.updatedAt) >= BREAK_MS;
  return {
    title: back ? "Welcome back. This chat is long" : "This chat is getting long",
    detail: "Going on from a short note uses less of your plan.",
  };
}
