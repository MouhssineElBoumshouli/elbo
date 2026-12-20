const ABANDONED_AFTER_MS = 10 * 60_000;

/**
 * Whether an index lock is so old that the Git which made it must be gone. Only for reading past
 * it: the file stays, because a very slow commit hook can still hold it.
 */
export const isAbandonedIndexLock = (modifiedAtMs: number | undefined, nowMs: number): boolean =>
  modifiedAtMs !== undefined && nowMs - modifiedAtMs >= ABANDONED_AFTER_MS;
