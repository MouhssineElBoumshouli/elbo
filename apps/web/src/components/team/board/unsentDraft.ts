// team-layer: the draft a task's "Start" already opened and nobody sent yet, so a second click goes
// back to it instead of adding one more. Pure.
interface Drafts {
  readonly draftsByThreadKey: Readonly<Record<string, { readonly prompt: string } | undefined>>;
  readonly draftThreadsByThreadKey: Readonly<
    Record<
      string,
      { readonly projectId: string; readonly threadId: string; readonly promotedTo?: unknown }
    >
  >;
}

export function unsentDraft(
  drafts: Drafts,
  task: {
    readonly projectId: string;
    readonly prompt: string;
    /** The chat the task was started in: its message may have been changed since. */
    readonly threadId: string | null;
  },
): string | null {
  const waiting = Object.entries(drafts.draftThreadsByThreadKey).filter(
    ([key, draft]) =>
      draft.projectId === task.projectId &&
      draft.promotedTo == null &&
      drafts.draftsByThreadKey[key] !== undefined,
  );
  const found =
    waiting.find(([, draft]) => draft.threadId === task.threadId) ??
    waiting.find(([key]) => drafts.draftsByThreadKey[key]?.prompt.trim() === task.prompt.trim());
  return found?.[0] ?? null;
}
