// team-layer: what "Share with the team" commits and pushes (team/FINISH_LINE.md row 8): exactly the
// plan files this save writes, and never a file that already holds the person's own unsaved work.

/** The files a shared save changes, by repo path. */
export function sharePaths(
  files: ReadonlyArray<{ readonly path: string; readonly status: string }>,
): ReadonlyArray<string> {
  return files.filter((file) => file.status !== "unchanged").map((file) => file.path);
}

/**
 * The share commit: these paths, unless one of them already has changes of the person's own (from
 * `git status` before the save), which the commit would carry along.
 */
export function shareCommit(paths: ReadonlyArray<string>, dirtyBefore: ReadonlyArray<string>) {
  const dirty = new Set(dirtyBefore);
  return { paths, blocked: paths.filter((path) => dirty.has(path)) };
}

/** Paths from `git status --porcelain`, renames as their new path. */
export function porcelainPaths(output: string): ReadonlyArray<string> {
  return output
    .replaceAll("\r\n", "\n")
    .split("\n")
    .filter((line) => line.length > 3)
    .map((line) => {
      const path = line.slice(3).replace(/\r$/u, "");
      const renamed = path.split(" -> ");
      return (renamed.at(-1) ?? path).replace(/^"|"$/gu, "");
    });
}

/** Why a share can't commit, in words; null when it can. */
export function shareBlockedText(blocked: ReadonlyArray<string>): string | null {
  if (blocked.length === 0) return null;
  const list = blocked.join(", ");
  return `${list} ${blocked.length === 1 ? "has" : "have"} your own unsaved changes, which sharing would send to the team. Save or undo them first (or turn off "Tell AI tools" for AGENTS.md and CLAUDE.md).`;
}
