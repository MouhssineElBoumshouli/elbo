// team-layer: the files a chat changed, as the "Changes" card lists them. Pure.
import type { ReviewDiffFileStat } from "@t3tools/contracts/review";
import type { VcsStatusResult } from "@t3tools/contracts/git";
import { resolveWorkspaceFilePath, workspaceRelativeFilePath } from "@t3tools/shared/path";

export interface ChangedFile {
  readonly path: string;
  readonly name: string;
  readonly folder: string;
  /** Null when the file is gone, so there is nothing to open. */
  readonly openPath: string | null;
  readonly what: "new" | "deleted" | "edited";
}

/** Git names files from the repository's top folder; a chat can live in a folder below it. Null
 * when the file is outside this chat's folder, which Elbo cannot open from here. */
export const openPathInChat = (path: string, root: string, cwd: string): string | null =>
  workspaceRelativeFilePath(resolveWorkspaceFilePath(path, root), cwd);

export function splitPath(path: string): { readonly name: string; readonly folder: string } {
  const slash = path.lastIndexOf("/");
  return { name: path.slice(slash + 1), folder: slash === -1 ? "" : path.slice(0, slash) };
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
    .flatMap((file): ReadonlyArray<ChangedFile> => {
      // A file of another folder in the same repository is not this chat's to show.
      const inChat = openPathInChat(file.path, root, input.cwd);
      if (inChat === null) return [];
      const deleted = file.changeType === "deleted";
      return [
        {
          path: file.path,
          ...splitPath(inChat),
          openPath: deleted ? null : inChat,
          what: deleted ? "deleted" : file.changeType === "new" ? "new" : "edited",
        },
      ];
    })
    .toSorted(
      (a, b) => Number(isPage(b.path)) - Number(isPage(a.path)) || a.path.localeCompare(b.path),
    );
}
