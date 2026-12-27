// team-layer: the files a chat changed, as the "Changes" card lists them. Pure.
import type { ReviewDiffFileStat } from "@t3tools/contracts/review";
import type { VcsStatusResult } from "@t3tools/contracts/git";
import { resolveWorkspaceFilePath, workspaceRelativeFilePath } from "@t3tools/shared/path";

export interface ChangedFile {
  readonly path: string;
  readonly name: string;
  readonly folder: string;
  /** Null when there is nothing to open: the file is gone, or outside this chat's folder. */
  readonly openPath: string | null;
  readonly what: "new" | "deleted" | "edited";
}

/** Pages first, since a page is what the person wants to look at; then by name. */
const isPage = (path: string) => /\.html?$/i.test(path);

export function changedFiles(input: {
  /** Everything since the team's version, when there is one to compare with. */
  readonly compared: ReadonlyArray<ReviewDiffFileStat> | undefined;
  readonly status: VcsStatusResult | null;
  readonly cwd: string;
}): ReadonlyArray<ChangedFile> {
  const tree = input.status?.workingTree;
  const root = tree?.rootPath ?? input.cwd;
  const listed =
    input.compared ??
    (tree?.files ?? []).map((file) => ({ path: file.path, changeType: undefined }));
  return listed
    .map((file) => {
      const slash = file.path.lastIndexOf("/");
      const deleted = file.changeType === "deleted";
      return {
        path: file.path,
        name: file.path.slice(slash + 1),
        folder: slash === -1 ? "" : file.path.slice(0, slash),
        openPath: deleted
          ? null
          : workspaceRelativeFilePath(resolveWorkspaceFilePath(file.path, root), input.cwd),
        what: deleted ? ("deleted" as const) : file.changeType === "new" ? "new" : "edited",
      } satisfies ChangedFile;
    })
    .toSorted(
      (a, b) => Number(isPage(b.path)) - Number(isPage(a.path)) || a.path.localeCompare(b.path),
    );
}
