// team-layer: under the AI's last answer, the pages it just made, each with "Open page". The answer
// itself often names only a file, which says nothing about how to look at it.
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { AppWindowIcon } from "lucide-react";

import { Button } from "../../ui/button";
import { useOpenPage } from "./useOpenPage";

export function TeamMadePages(props: {
  readonly threadRef: ScopedThreadRef;
  readonly cwd: string;
  readonly paths: ReadonlyArray<string>;
}) {
  const openPage = useOpenPage(props.threadRef, props.cwd);
  if (openPage === null) return null;
  return (
    <ul aria-label="Pages the AI made" className="chat-content-lane flex list-none flex-col gap-2">
      {props.paths.map((path) => (
        <li
          key={path}
          className="flex items-center gap-3 rounded-xl border border-border/80 bg-card px-3 py-2"
        >
          <AppWindowIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate text-sm">{path}</span>
          <Button
            size="compact"
            variant="outline"
            aria-label={`Open page ${path}`}
            onClick={() => void openPage(path)}
          >
            Open page
          </Button>
        </li>
      ))}
    </ul>
  );
}
