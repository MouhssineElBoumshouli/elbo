// team-layer: the message that carries a "Fresh start" note. The note is an ordinary message, so
// every AI gets all of it (Codex cuts a longer briefing), it shows in the chat, and Undo covers it.
const HEADING = "Fresh start. This is the note from earlier in this chat:";
const END = "\n\n---\n";

export const freshStartMessage = (note: string, threadId: string): string =>
  `${HEADING}\n\n${note.trim()}${END}If something you need is missing from the note, look it up in the earlier messages of this chat with t3_thread_read (thread ${threadId}) and read only the part you need. If you cannot read it, ask me. Do not guess. First tell me in two or three short sentences where we stand and what you would do next. Then wait for my answer.`;

/** The note inside such a message, or null for any other message. */
export function noteOfFreshStart(text: string): string | null {
  if (!text.startsWith(HEADING)) return null;
  const end = text.lastIndexOf(END);
  return text.slice(HEADING.length, end === -1 ? undefined : end).trim();
}
