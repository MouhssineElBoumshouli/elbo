// team-layer: the pages the AI made or changed last. Pure.
import type { ThreadCheckpointSummary } from "@t3tools/client-runtime/state/thread-checkpoints";

import { openPathInChat, splitPath } from "./changedFiles.logic";

const SHOWN = 3;

/**
 * As git names them, from the repository's top folder. An answer that changed nothing, such as one
 * about a helper that finished, leaves the page made before it on offer.
 */
export function madePages(
  summaries: ReadonlyArray<Pick<ThreadCheckpointSummary, "files">>,
): ReadonlyArray<string> {
  const files = summaries.findLast(({ files }) => files.length > 0)?.files ?? [];
  return files
    .filter((file) => file.kind !== "deleted" && /\.html?$/i.test(file.path))
    .map((file) => file.path);
}

/** The ones this chat can open, named from its own folder. */
export function pagesInChat(paths: ReadonlyArray<string>, root: string, cwd: string) {
  return paths
    .flatMap((path) => {
      const openPath = openPathInChat(path, root, cwd);
      return openPath === null ? [] : [{ ...splitPath(openPath), openPath }];
    })
    .slice(0, SHOWN);
}
