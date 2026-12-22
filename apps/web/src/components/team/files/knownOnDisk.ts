/** The server takes at most 32; the first is the text the edit started from. */
const MAX_KNOWN = 32;

/** A write whose answer never came may have landed, so its text joins the ones the file may hold. */
export function knownAfterAttempt(
  known: ReadonlyArray<string>,
  attempted: string,
): ReadonlyArray<string> {
  if (known.includes(attempted)) return known;
  const all = [...known, attempted];
  return all.length <= MAX_KNOWN ? all : [all[0]!, ...all.slice(all.length - (MAX_KNOWN - 1))];
}
