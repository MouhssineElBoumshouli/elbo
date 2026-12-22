// team-layer: which lines others wrote are gone from a combined version, pure. Two people changing
// one line often end up in one new line, so a line counts as gone only when a word of it is.

const WORD = /[\p{L}\p{N}_]+/gu;

const countWords = (text: string) => {
  const counts = new Map<string, number>();
  for (const [word] of text.matchAll(WORD)) counts.set(word, (counts.get(word) ?? 0) + 1);
  return counts;
};

const lines = (text: string) => text.split("\n").map((line) => line.trim());

/** `before` is the version both sides started from, `theirs` the one others shared. */
export const droppedLines = (input: {
  readonly before: string;
  readonly theirs: string;
  readonly combined: string;
}): ReadonlyArray<string> => {
  const had = new Set(lines(input.before));
  const kept = new Set(lines(input.combined));
  const before = countWords(input.before);
  const theirs = countWords(input.theirs);
  const combined = countWords(input.combined);
  const gone = (word: string) => {
    const added = (theirs.get(word) ?? 0) > (before.get(word) ?? 0);
    const now = combined.get(word) ?? 0;
    return added && (now === 0 || now <= (before.get(word) ?? 0));
  };
  return [...new Set(lines(input.theirs))].filter(
    (line) =>
      !had.has(line) && !kept.has(line) && [...line.matchAll(WORD)].some(([word]) => gone(word)),
  );
};
