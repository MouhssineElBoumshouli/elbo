// team-layer: "Get the latest" (team/FINISH_LINE.md row 8). Pure: when a teammate's shared files on
// GitHub are newer, what to say, and whether pulling them in is safe. It never overwrites work.

/** The team's shared files: what a shared plan and its decisions change. */
const SHARED = [/^\.team\//u, /^AGENTS\.md$/u, /^CLAUDE\.md$/u];
const isShared = (path: string) => SHARED.some((pattern) => pattern.test(path));

export interface IncomingCommit {
  readonly author: string;
  readonly subject: string;
  readonly files: ReadonlyArray<string>;
}

/** `git log --format=%x1e%an%x1f%s --name-only`, newest first. */
export function parseIncoming(output: string): ReadonlyArray<IncomingCommit> {
  return output
    .split("\x1e")
    .map((block) => block.trim())
    .filter((block) => block !== "")
    .map((block) => {
      const [head = "", ...files] = block.split("\n");
      const [author = "", subject = ""] = head.split("\x1f");
      return {
        author: author.trim(),
        subject: subject.trim(),
        files: files.map((f) => f.trim()).filter(Boolean),
      };
    });
}

/** "New plan from Mouhssine. Get it", or null when this folder has everything. */
export function teamUpdate(commits: ReadonlyArray<IncomingCommit>) {
  if (commits.length === 0) return null;
  const shared = commits.filter((commit) => commit.files.some(isShared));
  if (shared.length === 0) {
    const [newest] = commits;
    const more = commits.length - 1;
    const title = newest!.subject.replace(/^Share: /u, "");
    return {
      from: newest!.author,
      text: `${newest!.author} shared “${title}”${more === 0 ? "" : ` and ${more} more`}. This project's folder does not have it yet.`,
    };
  }
  const from = shared[0]!.author;
  const plan = shared.some((commit) => commit.files.includes(".team/plan.md"));
  return { from, text: plan ? `New plan from ${from}.` : `New team files from ${from}.` };
}

/** What Git said, on one line; its last line is only "Aborting". */
export function gitReason(stderr: string): string {
  const said = stderr
    .split("\n")
    .map((line) => line.replace(/^(?:error|fatal|hint):\s*/u, "").trim())
    .filter((line) => line !== "" && line !== "Aborting");
  return said.length === 0
    ? "Git could not bring the team's files in. Try again."
    : said.slice(0, 5).join(" ");
}

export type PullSafety =
  | { readonly safe: true }
  | { readonly safe: false; readonly reason: string; readonly files: ReadonlyArray<string> };

/**
 * Safe only as a fast-forward that touches none of the person's unsaved files: then nothing of theirs
 * can be lost, and Git has nothing to merge.
 */
export function pullSafety(input: {
  readonly incomingFiles: ReadonlyArray<string>;
  readonly unsavedFiles: ReadonlyArray<string>;
  /** Saved versions in this folder that GitHub does not have. */
  readonly ahead: number;
  readonly caseInsensitive?: boolean;
}): PullSafety {
  const key = (file: string) =>
    (input.caseInsensitive ? file.toLowerCase() : file).replaceAll("\\", "/");
  const incoming = new Set(input.incomingFiles.map(key));
  const inTheWay = input.unsavedFiles.filter((file) => incoming.has(key(file)));
  if (inTheWay.length > 0) {
    return {
      safe: false,
      files: inTheWay,
      reason: `Your unsaved changes to ${inTheWay.join(", ")} would be overwritten, so nothing was changed. Save or undo them, then click Get it again.`,
    };
  }
  if (input.ahead > 0) {
    return {
      safe: false,
      files: [],
      reason: `This folder has ${input.ahead} saved ${input.ahead === 1 ? "version" : "versions"} that GitHub doesn't have yet, so the team's files can't simply be laid on top. Nothing was changed. Upload your versions first, or ask the agent in a chat to combine them.`,
    };
  }
  return { safe: true };
}
