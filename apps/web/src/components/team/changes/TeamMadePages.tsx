// team-layer: under the AI's last answer, the pages it just made, each with "Open page". The answer
// itself often names only a file, which says nothing about how to look at it.
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { AppWindowIcon } from "lucide-react";

import { useEnvironmentQuery } from "~/state/query";
import { vcsEnvironment } from "~/state/vcs";

import { Button } from "../../ui/button";
import { pagesInChat } from "./madePages.logic";
import { useOpenPage } from "./useOpenPage";

export function TeamMadePages(props: {
  readonly threadRef: ScopedThreadRef;
  readonly cwd: string;
  readonly paths: ReadonlyArray<string>;
}) {
  const browser = useOpenPage(props.threadRef, props.cwd);
  const status = useEnvironmentQuery(
    vcsEnvironment.status({
      environmentId: props.threadRef.environmentId,
      input: { cwd: props.cwd },
    }),
  ).data;
  if (browser === null || status === null) return null;
  const pages = pagesInChat(props.paths, status.workingTree.rootPath ?? props.cwd, props.cwd);
  if (pages.length === 0) return null;
  return (
    <ul
      aria-label="Pages the AI made"
      className="chat-content-lane flex list-none flex-col gap-2 pb-3"
    >
      {pages.map(({ name, folder, openPath }) => (
        <li
          key={openPath}
          className="flex items-center gap-3 rounded-xl border border-border/80 bg-card px-3 py-2"
        >
          <AppWindowIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <span className="flex min-w-0 flex-1 items-baseline gap-2">
            <span className="min-w-0 truncate text-sm">{name}</span>
            {folder === "" ? null : (
              <span className="min-w-0 shrink-[2] truncate text-xs text-muted-foreground">
                in {folder}
              </span>
            )}
          </span>
          <Button
            size="compact"
            variant="outline"
            aria-label={`Open page ${name}`}
            disabled={browser.opening !== null}
            onClick={() => void browser.openPage(openPath)}
          >
            {browser.opening === openPath ? "Opening…" : "Open page"}
          </Button>
        </li>
      ))}
    </ul>
  );
}
