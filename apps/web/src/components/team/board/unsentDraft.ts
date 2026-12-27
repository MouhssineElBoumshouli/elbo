// team-layer: the draft a task's "Start" already opened and nobody sent yet, so a second click goes
// back to it instead of adding one more. Pure.
interface Drafts {
  readonly draftsByThreadKey: Readonly<Record<string, { readonly prompt: string } | undefined>>;
  readonly draftThreadsByThreadKey: Readonly<
    Record<string, { readonly projectId: string; readonly promotedTo?: unknown }>
  >;
}

export function unsentDraft(drafts: Drafts, projectId: string, prompt: string): string | null {
  const found = Object.entries(drafts.draftThreadsByThreadKey).find(
    ([key, draft]) =>
      draft.projectId === projectId &&
      draft.promotedTo == null &&
      drafts.draftsByThreadKey[key]?.prompt.trim() === prompt.trim(),
  );
  return found?.[0] ?? null;
}
