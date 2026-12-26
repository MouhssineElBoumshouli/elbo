// team-layer: state-tree folders that belong to one server (PROJECTS_PLAN.md slice 3). A path
// `<folder>/<login>/<environmentId>/…` belongs to the server that writes
// `writers/<login>/<environmentId>.json`, so that server's own files are the whole truth there: a
// file it removed locally must also leave the shared tree, or it would stay there forever.
import { TEAM_STATE_COPIES_DIRECTORY } from "@t3tools/contracts/teamChatCopy";
import { TEAM_STATE_WRITERS_DIRECTORY } from "@t3tools/contracts/teamState";

const OWNED_FOLDERS: ReadonlyArray<string> = [TEAM_STATE_COPIES_DIRECTORY];
const WRITER_PATH = new RegExp(`^${TEAM_STATE_WRITERS_DIRECTORY}/([^/]+)/([^/]+)\\.json$`, "u");

/** Paths of `tree` in folders this server owns that are no longer among its own files. */
export const staleOwnedPaths = (
  tree: Iterable<string>,
  mine: ReadonlyArray<string>,
): ReadonlyArray<string> => {
  const owned = mine.flatMap((file) => {
    const match = WRITER_PATH.exec(file);
    return match === null
      ? []
      : OWNED_FOLDERS.map((folder) => `${folder}/${match[1]}/${match[2]}/`);
  });
  if (owned.length === 0) return [];
  const kept = new Set(mine);
  return [...tree].filter(
    (file) => !kept.has(file) && owned.some((prefix) => file.startsWith(prefix)),
  );
};
