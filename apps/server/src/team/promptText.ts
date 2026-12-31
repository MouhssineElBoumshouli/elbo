/**
 * Small wording helpers shared by the texts Elbo gives agents (fork-only). Pure.
 *
 * @module promptText
 */

/** One line of at most `max` characters, cut with "…". */
export const oneLine = (text: string, max: number) => {
  const line = text.replace(/\s+/gu, " ").trim();
  return line.length <= max ? line : `${line.slice(0, max - 1).trimEnd()}…`;
};

/** "`a.ts`, `b.ts`" */
export const quoted = (paths: ReadonlyArray<string>) =>
  paths.map((path) => `\`${path}\``).join(", ");
